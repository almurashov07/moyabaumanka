import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { randomBytes } from 'node:crypto';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
const bundle = await build({
  entryPoints: ['worker/index.mjs'],
  bundle: true,
  format: 'esm',
  write: false,
});
const code = randomBytes(32).toString('hex');
const mf = new Miniflare(
  await convertV4MiniflareOptions({
    workers: [
      {
        name: 'aura',
        modules: true,
        script: bundle.outputFiles[0].text,
        compatibilityDate: '2026-06-01',
        bindings: {
          APP_ORIGIN: 'https://test.invalid',
          AURA_ACCESS: code,
          AI_TOKEN: 'simulation',
          CF_ACCOUNT: 'a'.repeat(32),
          FREE_ONLY: 'workers-free',
        },
        durableObjects: { BUDGET: { className: 'Budget', useSQLite: true } },
        ratelimits: { EDGE: { namespace_id: '8027', simple: { limit: 20, period: 60 } } },
        outboundService: async () =>
          new Response('data: {"choices":[{"delta":{"content":"Hello"}}]}\n\ndata: [DONE]\n\n', {
            headers: { 'content-type': 'text/event-stream' },
          }),
      },
    ],
  }),
);
try {
  const headers = {
    Origin: 'https://test.invalid',
    Authorization: 'Bearer ' + code,
    'Content-Type': 'application/json',
  };
  for (const [h, status] of [
    [{}, 403],
    [{ Origin: headers.Origin }, 401],
    [headers, 200],
  ]) {
    const r = await mf.dispatchFetch('https://worker.invalid/status', { headers: h });
    assert.equal(r.status, status);
    await r.text();
  }
  for (let i = 0; i < 7; i++) {
    const r = await mf.dispatchFetch('https://worker.invalid/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'qwen',
        receiver: 'Cloudflare Workers AI',
        day: '2026-12-17',
        text: 'Hi',
        intent: 'answer',
        mode: 'chat',
        history: [],
        context: {},
      }),
    });
    assert.equal(r.status, i === 6 ? 429 : 200);
    if (i < 6) assert.match(await r.text(), /Hello/);
  }
  console.log('PASS workerd: origin / auth / SSE / quota');
} finally {
  await mf.dispose();
}
