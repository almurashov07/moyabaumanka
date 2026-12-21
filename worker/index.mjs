import { models, valid, readSSE, taskOK } from '../shared/policy.mjs';
import { messages } from './prompt.mjs';

// A single per-deployment Durable Object. Reserve before every attempt, including retries.
// Counters contain no prompts or client identifiers.
export function charge(prev, now, cost) {
  const day = Math.floor(now / 86400000),
    min = Math.floor(now / 60000);
  const state = {
    day,
    min,
    count: prev?.min === min ? prev.count : 0,
    units: prev?.day === day ? prev.units : 0,
  };
  if (state.count >= 6 || state.units + cost > 9500) return null;
  state.count++;
  state.units += cost;
  return state;
}
export class Budget {
  constructor(state) {
    this.db = state.storage;
  }
  async fetch(req) {
    const cost = Number(new URL(req.url).pathname.slice(1));
    if (!Number.isInteger(cost) || cost < 1 || cost > 9500) return new Response(null, { status: 400 });
    const success = await this.db.transaction(async (t) => {
      const next = charge(await t.get('limit'), Date.now(), cost);
      if (!next) return false;
      await t.put('limit', next);
      return true;
    });
    return new Response(null, { status: success ? 204 : 429 });
  }
}
function available(env, local) {
  const keys = [];
  if (
    env.FREE_ONLY === 'workers-free' &&
    (typeof env.AI?.run === 'function' || (/^[a-f0-9]{32}$/i.test(env.CF_ACCOUNT) && env.AI_TOKEN))
  ) keys.push('qwen', 'coder');
  if (local) return ['own'];
  if (
    env.OWN_TOKEN &&
    /^https:\/\/[a-z0-9.-]+$/i.test(env.OWN_ORIGIN || '') &&
    env.OWN_ORIGIN !== 'https://replace.invalid'
  )
    keys.push('own');
  return keys;
}
async function auth(req, env) {
  const secret = env.AURA_ACCESS;
  if (!/^[a-f0-9]{64}$/.test(secret || '')) return false;
  const h = req.headers.get('authorization') || '';
  if (!/^Bearer [a-f0-9]{64}$/.test(h)) return false;
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= secret.charCodeAt(i) ^ h.charCodeAt(i + 7);
  return diff === 0;
}
async function input(req) {
  if (!req.body || Number(req.headers.get('content-length')) > 42000) throw Error();
  const r = req.body.getReader(),
    d = new TextDecoder('utf-8', { fatal: true });
  let size = 0,
    s = '';
  while (true) {
    const { done, value } = await r.read();
    if (done) break;
    if ((size += value.length) > 42000) {
      r.cancel().catch(() => {});
      throw Error();
    }
    s += d.decode(value, { stream: true });
  }
  const obj = JSON.parse(s + d.decode());
  if (!valid(obj)) throw Error();
  return obj;
}
export function provider(x, env) {
  const own = x.model === 'own',
    draft = x.intent === 'draft';
  const payload = {
    model: models[x.model].id,
    messages: messages(x),
    stream: !draft,
    max_tokens: draft ? 1100 : 2000,
  };
  if (x.model === 'qwen') payload.reasoning_effort = 'low';
  if (draft && x.model !== 'coder') payload.response_format = { type: 'json_object' };
  const body = JSON.stringify(payload);
  // Conservative estimate using bytes, template headroom and the full output cap.
  const bytes = new TextEncoder().encode(body).length + 1024;
  const cost = own
    ? 100
    : Math.ceil(
        1.1 *
          (bytes * (x.model === 'coder' ? 0.06 : 0.041) +
            payload.max_tokens * (x.model === 'coder' ? 0.091 : 0.291)),
      );
  return {
    body,
    cost,
    url: own
      ? env.OWN_ORIGIN + '/v1/chat/completions'
      : 'https://api.cloudflare.com/client/v4/accounts/' + env.CF_ACCOUNT + '/ai/v1/chat/completions',
    token: own ? env.OWN_TOKEN : env.AI_TOKEN,
  };
}
export function gateway(local = false) {
  return {
    async fetch(req, env) {
      const u = new URL(req.url);
      if (
        !env.APP_ORIGIN ||
        env.APP_ORIGIN === 'https://replace.invalid' ||
        req.headers.get('Origin') !== env.APP_ORIGIN ||
        (!local && !/^https:\/\/[a-z0-9.-]+$/i.test(env.APP_ORIGIN))
      )
        return new Response(null, { status: 403 });
      const headers = {
        'Access-Control-Allow-Origin': env.APP_ORIGIN,
        Vary: 'Origin',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': 'authorization,content-type',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      };
      const json = (status, body = {}) => Response.json(body, { status, headers });
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      const controller = new AbortController();
      const cancel = () => controller.abort();
      req.signal.addEventListener('abort', cancel, { once: true });
      const timeout = setTimeout(cancel, 65000);
      let streaming = false;
      try {
        if (!(await env.EDGE.limit({ key: req.headers.get('CF-Connecting-IP') || 'unknown' })).success)
          return json(429);
        if (!(await auth(req, env))) return json(401);
        const keys = available(env, local);
        if (u.pathname === '/status' && req.method === 'GET')
          return json(200, { models: keys, own: keys.includes('own') ? env.OWN_ORIGIN : null });
        if (u.pathname !== '/chat' || req.method !== 'POST' || u.search) return json(404);
        if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return json(415);
        let x;
        try {
          x = await input(req);
        } catch {
          return json(400);
        }
        if (!keys.includes(x.model)) return json(403);
        if (x.model === 'own' && x.destination !== env.OWN_ORIGIN) return json(403);
        const p = provider(x, env),
          budget = env.BUDGET.get(env.BUDGET.idFromName('personal'));
        let res;
        for (let i = 0; i < 2; i++) {
          if (controller.signal.aborted) return json(504);
          const receipt = await budget.fetch('https://quota.internal/' + p.cost);
          if (!receipt.ok) return json(receipt.status === 429 ? 429 : 503);
          if (x.model !== 'own' && typeof env.AI?.run === 'function') {
            const { model, ...params } = JSON.parse(p.body);
            const signal = controller.signal;
            const value = await new Promise((resolve, reject) => {
              const stop = () => reject(signal.reason);
              if (signal.aborted) return stop();
              signal.addEventListener('abort', stop, { once: true });
              Promise.resolve().then(() => env.AI.run(model, params)).then(
                value => {
                  if (signal.aborted) {
                    const stream = value instanceof Response ? value.body : value;
                    if (stream instanceof ReadableStream) stream.cancel().catch(() => {});
                  } else resolve(value);
                },
                reject,
              ).finally(() => signal.removeEventListener('abort', stop));
            });
            res = value instanceof Response ? value :
              value instanceof ReadableStream ? new Response(value, { headers: { 'content-type': 'text/event-stream' } }) :
              Response.json(value);
          } else {
            res = await fetch(p.url, {
              method: 'POST',
              redirect: 'manual',
              headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' },
              body: p.body,
              signal: controller.signal,
            });
          }
          if (!i && [502, 503, 504].includes(res.status)) {
            await res.body?.cancel();
            continue;
          }
          break;
        }
        if (!res.ok) {
          await res.body?.cancel();
          return json([402, 429].includes(res.status) ? 429 : 502);
        }
        if (x.intent === 'draft') {
          const value = await res.json(),
            raw = value.choices?.[0]?.message?.content ?? value.result?.response ?? value.response;
          if (typeof raw !== 'string' && !taskOK(raw)) return json(502);
          if (typeof raw === 'string' && raw.length > 5000) return json(502);
          const task = typeof raw === 'string' ? JSON.parse(raw.replace(/^\x60{3}(json)?\s*|\s*\x60{3}$/g, '')) : raw;
          if (!taskOK(task)) return json(422);
          return json(200, { task });
        }
        if (!res.body || !res.headers.get('content-type')?.includes('text/event-stream')) return json(502);
        const enc = new TextEncoder();
        const body = new ReadableStream({
          start(c) {
            const send = (s) => c.enqueue(enc.encode('data: ' + s + '\n\n'));
            readSSE(res.body, (t) => send(JSON.stringify({ response: t })))
              .then(() => send('[DONE]'))
              .catch((e) => {
                try {
                  send(JSON.stringify({ error: e.message === 'length' ? 'length' : 'stream' }));
                } catch {}
              })
              .finally(() => {
                clearTimeout(timeout);
                try {
                  c.close();
                } catch {}
              });
          },
          cancel,
        });
        streaming = true;
        return new Response(body, {
          headers: { ...headers, 'Content-Type': 'text/event-stream; charset=utf-8' },
        });
      } catch {
        return json(controller.signal.aborted ? 504 : 502);
      } finally {
        if (!streaming) clearTimeout(timeout);
      }
    },
  };
}
export default gateway();
