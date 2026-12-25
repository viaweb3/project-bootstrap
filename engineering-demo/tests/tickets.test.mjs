import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from '../src/server.js';

async function client(t) {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/tickets`;
  return async (status, path = '', method = 'POST', body, type = 'application/json') => {
    const result = await fetch(url + path, {
      method, headers: { 'Content-Type': type },
      body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
    });
    assert.equal(result.status, status, `${method} /tickets${path}`);
    assert.match(result.headers.get('content-type'), /^application\/json/);
    const data = await result.json();
    if (status >= 400) assert.equal(typeof data.error, 'string');
    return data;
  };
}

test('create, retrieve and close a ticket twice without touching another ticket', async t => {
  const call = await client(t);
  const original = { id: 1, summary: '修复搜索', status: 'open' };
  assert.deepEqual(await call(201, '', 'POST', { summary: ' 修复搜索 ' }), original);
  const second = await call(201, '', 'POST', { summary: '第二项' });
  assert.equal(second.id, 2);
  await call(400, '/1/close', 'POST', {});
  assert.deepEqual(await call(200, '/1', 'GET'), original);
  const closed = { ...original, status: 'closed' };
  assert.deepEqual(await call(200, '/1/close'), closed);
  assert.deepEqual(await call(200, '/1/close'), closed);
  assert.deepEqual(await call(200, '/1', 'GET'), closed);
  assert.deepEqual(await call(200, '/2', 'GET'), second);
});

test('legacy title and matching aliases normalize to the public summary', async t => {
  const call = await client(t);
  for (const body of [{ title: ' old ' }, { title: 'old', summary: ' old' }]) {
    const ticket = await call(201, '', 'POST', body, 'application/json; charset=utf-8');
    assert.equal(ticket.summary, 'old');
    assert.equal(Object.hasOwn(ticket, 'title'), false);
  }
});

test('reject ambiguous and malformed payloads without creating a ticket', async t => {
  const call = await client(t);
  for (const body of [
    {}, [], null, 'text', { summary: '  ' }, { title: 1 }, { summary: null, title: 'ok' },
    { title: 'A', summary: 'B' }, { summary: 'A', status: 'closed' }, { summary: '\ud800' },
    Buffer.from('{'), Buffer.from([0xff]),
  ]) await call(400, '', 'POST', body);
  await call(415, '', 'POST', { summary: 'A' }, 'text/plain');
  await call(404, '/1', 'GET');
});

test('Unicode limit counts code points and request limit counts encoded bytes', async t => {
  const call = await client(t);
  const summary = '🍊'.repeat(120);
  assert.equal((await call(201, '', 'POST', { summary })).summary, summary);
  await call(400, '', 'POST', { title: summary + 'a' });
  const bytes = Buffer.from(JSON.stringify({ summary }));
  const atLimit = Buffer.concat([bytes, Buffer.alloc(8192 - bytes.length, 32)]);
  await call(201, '', 'POST', atLimit);
  await call(413, '', 'POST', Buffer.concat([atLimit, Buffer.from(' ')]));
});

test('unsupported methods, unknown ids and noncanonical routes do not create tickets', async t => {
  const call = await client(t);
  await call(405, '', 'GET');
  await call(405, '/1', 'DELETE');
  await call(404, '/1/close');
  await call(404, '/01', 'GET');
  await call(404, '/1', 'GET');
});
