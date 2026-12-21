import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import { models } from '../shared/policy.mjs';
test('Локальный сервер, подмена получателя, поток с макета Ollama', async (t) => {
  const mock = createServer((req, res) => {
    assert.equal(req.url, '/v1/chat/completions');
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end('data: {"choices":[{"delta":{"content":"Проверка"}}]}\n\ndata: [DONE]\n\n');
  });
  mock.listen(11434, '127.0.0.1');
  try {
    await once(mock, 'listening');
  } catch {
    return t.skip('Порт Ollama занят');
  }
  const p = spawn(process.execPath, ['local.mjs']);
  try {
    const [out] = await once(p.stdout, 'data');
    const origin = 'http://127.0.0.1:8789';
    const headers = {
      Authorization: 'Bearer ' + out.toString().trim().split('\n').at(-1),
      Origin: origin,
      'Content-Type': 'application/json',
    };
    assert.equal((await fetch(origin + '/status')).status, 401);
    assert.equal((await fetch(origin + '/worker/index.mjs')).status, 404);
    assert.equal((await fetch(origin + '/')).status, 200);
    assert.deepEqual((await (await fetch(origin + '/status', { headers })).json()).models, ['own']);
    const send = (destination) =>
      fetch(origin + '/chat', {
        headers,
        method: 'POST',
        body: JSON.stringify({
          model: 'own',
          receiver: models.own.host,
          destination,
          day: '2026-12-17',
          text: 'Hi',
          intent: 'answer',
          mode: 'chat',
          history: [],
          context: {},
        }),
      });
    assert.equal((await send('https://other.invalid')).status, 403);
    assert.match(await (await send('http://127.0.0.1:11434')).text(), /Проверка/);
  } finally {
    p.kill();
    mock.close();
  }
});
