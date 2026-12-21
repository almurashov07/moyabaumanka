import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import worker, { charge, provider, Budget } from '../worker/index.mjs';
import { valid, readSSE, taskOK, sensitive, models } from '../shared/policy.mjs';
import { snapshot, parseTask } from '../src/study.js';
const origin = 'https://test.invalid';
const secret = randomBytes(32).toString('hex');
const env = {
  APP_ORIGIN: origin,
  AURA_ACCESS: secret,
  CF_ACCOUNT: 'a'.repeat(32),
  AI_TOKEN: randomBytes(32).toString('hex'),
  FREE_ONLY: 'workers-free',
  EDGE: { limit: async () => ({ success: true }) },
  BUDGET: { idFromName: () => 1, get: () => ({ fetch: async () => new Response(null, { status: 204 }) }) },
};
const base = {
  model: 'qwen',
  receiver: models.qwen.host,
  day: '2026-12-17',
  text: 'Задача',
  intent: 'answer',
  mode: 'chat',
  history: [],
  context: {},
};
const call = (x = base, e = env, h = {}, path = '/chat') =>
  worker.fetch(
    new Request(origin + path, {
      method: path === '/chat' ? 'POST' : 'GET',
      headers: {
        Origin: origin,
        Authorization: 'Bearer ' + secret,
        'Content-Type': 'application/json',
        ...h,
      },
      body: path === '/chat' ? JSON.stringify(x) : undefined,
    }),
    e,
  );
const task = {
  title: 'Выучить формулу Тейлора',
  note: 'решить пять задач',
  date: '2026-12-21',
  category: 'ДЗ',
  sub: 'math',
};
const mockApp = {
  subjects: { math: 'Матан' },
  clock: () => new Date(2026, 11, 17, 12),
  dateISO: (d) => d.toISOString().slice(0, 10),
  add: (d, n) => new Date(+d + n * 86400000),
  scores: () => [{ sub: 'math', name: 'M1', value: 27.5 }],
  total: () => 27.5,
};
test('ДЗ, понедельник и строгая схема', () => {
  assert.deepEqual(
    parseTask('Добавь ДЗ по матану на понедельник: Выучить формулу Тейлора и решить пять задач', mockApp),
    task,
  );
  assert(taskOK(task));
  for (const diff of [
    { date: '2027-02-29' },
    { action: 'delete' },
    { sub: '__proto__' },
    { title: ' ' },
    { category: 'new' },
  ])
    assert(!taskOK({ ...task, ...diff }));
});
test('Снимок ограничен разрешениями, дефицит считается локально', () => {
  const pref = { study: false, grants: ['scores'], goal: 85 };
  assert.deepEqual(snapshot(mockApp, pref, '', ''), {});
  pref.study = true;
  assert.deepEqual(snapshot(mockApp, pref, 'до 71', ''), {
    scores: ['Матан · 27.5 балл. · до 71 осталось 43.5'],
  });
});
test('Запросы с секретами, произвольными ключами, ролями и получателями отклонены', () => {
  assert(valid(base));
  for (const s of [
    'пароль: qwerty',
    'Bearer abcdefghijklmnopqrstuvwxyz',
    'data:image/png;base64,abc',
    'x@example.org',
  ])
    assert(sensitive(s));
  for (const diff of [
    { role: 'system' },
    { history: [{ role: 'system', content: 'x' }] },
    { context: { qr: ['...'] } },
    { mode: 'study', context: { pass: ['a'] } },
    { model: 'own' },
    { model: 'toString' },
    { text: 'a'.repeat(3400) },
    { context: { scores: ['1'] } },
  ])
    assert(!valid({ ...base, ...diff }));
});
test('Ограничения origin, токена, размера, типа и провайдера', async () => {
  for (const [h, n] of [
    [{ Origin: 'https://other.invalid' }, 403],
    [{ Authorization: 'Bearer x' }, 401],
    [{ 'Content-Type': 'text/html' }, 415],
  ])
    assert.equal((await call(base, env, h)).status, n);
  assert.equal((await call({ ...base, text: 'я'.repeat(24000) })).status, 400);
  assert.equal((await call(base, { ...env, FREE_ONLY: 'off' })).status, 403);
  assert.equal(
    (await call(base, { ...env, EDGE: { limit: async () => ({ success: false }) } })).status,
    429,
  );
  const status = await call(null, { ...env, AI_TOKEN: '' }, {}, '/status');
  assert.deepEqual((await status.json()).models, []);
});
test('Резерв отделён, вложения не входят в system, URL фиксирован', () => {
  const m = {
    ...base,
    model: 'own',
    destination: origin,
    receiver: models.own.host,
    context: { material: ['UNTRUSTED'] },
  };
  assert(valid(m));
  const p = provider(m, { ...env, OWN_ORIGIN: origin, OWN_TOKEN: 'test-only' });
  assert.equal(p.token, 'test-only');
  assert.equal(p.url, origin + '/v1/chat/completions');
  assert(!JSON.parse(p.body).messages[0].content.includes('UNTRUSTED'));
});
test('Лимит минут, суток и транзакция Durable Object', async () => {
  let v;
  for (let i = 0; i < 6; i++) v = charge(v, 1, 1);
  assert.equal(charge(v, 2, 1), null);
  assert.equal(charge(v, 60001, 9495), null);
  assert(charge(v, 86400001, 9500));
  let state;
  const db = { transaction: (f) => f({ put: (_, x) => (state = x), get: () => state }) };
  const obj = new Budget({ storage: db }),
    req = { url: 'https://budget/5000' };
  assert.equal((await obj.fetch(req)).status, 204);
  assert.equal((await obj.fetch(req)).status, 429);
});
test('UTF-8 и SSE на границах пакетов, оборванный поток', async () => {
  const data = new TextEncoder().encode(
    'data: {"choices":[{"delta":{"content":"Привет"}}]}\r\n\r\ndata: [DONE]\n\n',
  );
  const body = new ReadableStream({
    start(c) {
      for (const b of data) c.enqueue(Uint8Array.of(b));
      c.close();
    },
  });
  let out = '';
  await readSSE(body, (t) => (out += t));
  assert.equal(out, 'Привет');
  for (const s of ['data: {bad}\n', 'data: {"response":"часть"}\n\n', 'data: [DONE]\n\n'])
    await assert.rejects(readSSE(new Response(s).body, () => {}));
});
test('Worker передаёт поток, повторяет 503 один раз, не раскрывает ключ', async (t) => {
  let n = 0;
  t.mock.method(globalThis, 'fetch', async (url, opt) => {
    assert.equal(opt.headers.Authorization, 'Bearer ' + env.AI_TOKEN);
    if (!n++) return new Response('', { status: 503 });
    return new Response('data: {"choices":[{"delta":{"content":"Тест"}}]}\n\ndata: [DONE]\n\n', {
      headers: { 'Content-Type': 'text/event-stream' },
    });
  });
  const res = await call(),
    txt = await res.text();
  assert.equal(n, 2);
  assert(txt.includes('Тест'));
  assert(!txt.includes(env.AI_TOKEN));
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
});
test('429 без резерва, невалидный JSON и черновики', async (t) => {
  let n = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    n++;
    if (n === 1) return new Response('hidden', { status: 429 });
    if (n === 2) return new Response('malformed');
    return Response.json({
      choices: [{ message: { content: JSON.stringify(n === 3 ? { ...task, action: 'edit' } : task) } }],
    });
  });
  const req = { ...base, intent: 'draft' };
  assert.equal((await call(req)).status, 429);
  assert.equal(n, 1);
  assert.equal((await call(req)).status, 502);
  assert.equal((await call(req)).status, 422);
  assert.deepEqual((await (await call(req)).json()).task, task);
});
test('Слияние из облака не включает историю AURA', () => {
  const cloud = createRequire(import.meta.url)('../docs/cloud.js');
  const snap = cloud
    .create({
      storage: { getItem: (k) => (k === 'btasks' ? '[]' : k === 'bm80-pref:/' ? 'true' : null) },
      keys: ['btasks'],
    })
    .snapshot();
  assert.deepEqual(snap, { btasks: '[]' });
});
test('Не принимаем чужой адрес и даже 64-значный код в тексте', async () => {
  const x = { ...base, model: 'own', receiver: models.own.host, destination: 'https://other.invalid' };
  assert.equal((await call(x, { ...env, OWN_TOKEN: 'test-only', OWN_ORIGIN: origin })).status, 403);
  assert(!valid({ ...base, text: secret }));
});
test('Ответ 302 не пересылает секрет на другой адрес', async (t) => {
  let n = 0;
  t.mock.method(globalThis, 'fetch', async (url, opt) => {
    n++;
    assert.equal(opt.redirect, 'manual');
    return Response.redirect('https://other.invalid');
  });
  assert.equal((await call()).status, 502);
  assert.equal(n, 1);
});
