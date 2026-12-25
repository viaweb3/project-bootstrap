import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const control = args.length === 1 && args[0] === '--control'
const mutation = 'Reject non-JSON creation'

function local(url) {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(url) || Number(url.split(':')[2]) > 65535) {
    throw new Error('Use a disposable instance at http://127.0.0.1:PORT')
  }
  return url
}

function expect(ok, reason) {
  if (!ok) throw new Error(reason)
}

async function check(base, label) {
  async function call(method, path, expected, body, type = 'application/json') {
    const res = await fetch(base + path, {
      method, body, redirect: 'error', signal: AbortSignal.timeout(3000),
      headers: body === undefined ? {} : { 'content-type': type },
    })
    expect(res.status === expected, `Expected HTTP ${expected}, received ${res.status}`)
    expect(/^application\/json\b/i.test(res.headers.get('content-type')), 'Expected a JSON response')
    const data = await res.json().catch(() => { throw new Error('Malformed JSON response') })
    if (expected >= 400) expect(typeof data.error === 'string' && data.error.trim(), 'Missing error message')
    return data
  }
  const create = body => call('POST', '/tickets', 201, JSON.stringify(body))
  // This isolated Demo allocates consecutive IDs. Anchor each check to its own known ticket.
  async function rejected(status, body, type) {
    const { id } = await create({ summary: 'Marker before rejection' })
    await call('POST', '/tickets', status, body, type)
    await call('GET', '/tickets/' + (id + 1), 404)
  }
  const invalid = body => rejected(400, JSON.stringify(body))
  function ticket(data, summary, status = 'open', id = data.id) {
    expect(Number.isSafeInteger(data.id) && data.id > 0 && data.id === id, 'Invalid or changed ticket ID')
    expect(data.summary === summary && data.status === status, 'Unexpected ticket content or status')
    expect(!Object.hasOwn(data, 'title'), 'Unexpected legacy title in response')
  }

  const tests = [
    ['Create, read, close twice and read back', async () => {
      const t = await create({ summary: '  网络中断  ' })
      ticket(t, '网络中断')
      const path = '/tickets/' + t.id
      ticket(await call('GET', path, 200), '网络中断', 'open', t.id)
      for (let i = 0; i < 2; i++) {
        ticket(await call('POST', path + '/close', 200), '网络中断', 'closed', t.id)
      }
      ticket(await call('GET', path, 200), '网络中断', 'closed', t.id)
    }],
    ['Legacy field and ticket isolation', async () => {
      const old = await create({ title: '  旧客户端 ' })
      ticket(old, '旧客户端')
      const next = await create({ title: '新工单', summary: '新工单' })
      ticket(next, '新工单')
      expect(old.id !== next.id, 'Duplicate ticket ID')
      await call('POST', '/tickets/' + next.id + '/close', 200)
      ticket(await call('GET', '/tickets/' + old.id, 200), '旧客户端', 'open', old.id)
    }],
    ['Reject conflicting aliases', () => invalid({ title: '甲', summary: '乙' })],
    ['Reject blank, invalid and unknown fields', async () => {
      for (const body of [{ summary: '  ' }, { title: 1 }, { summary: 'x', status: 'closed' }]) await invalid(body)
    }],
    ['Unicode code point limits', async () => {
      const summary = '🧪'.repeat(120)
      ticket(await create({ summary }), summary)
      await invalid({ summary: summary + 'x' })
    }],
    ['Reject invalid JSON', () => rejected(400, '{')],
    [mutation, () => rejected(415, '{"summary":"x"}', 'text/plain')],
    ['Reject oversized body', () => rejected(413, JSON.stringify({ summary: 'x'.repeat(8192) }))],
    ['Reject nonempty close without changing state', async () => {
      const { id } = await create({ summary: '保留' })
      await call('POST', '/tickets/' + id + '/close', 400, '{}')
      ticket(await call('GET', '/tickets/' + id, 200), '保留', 'open', id)
      await call('GET', '/tickets/' + (id + 1), 404)
    }],
    ['Missing ticket', async () => {
      await call('GET', '/tickets/999999999', 404)
      await call('POST', '/tickets/999999999/close', 404)
    }],
  ]
  const failures = []
  for (const [name, run] of tests) {
    try { await run() } catch (error) {
      failures.push({ name, reason: error.message })
      console.log(`${label} FAIL ${name} · ${error.message}`)
    }
  }
  console.log(`${label} ${failures.length ? 'FAIL' : 'PASS'} ${tests.length - failures.length}/${tests.length}`)
  return failures
}

async function compare(urls) {
  const results = []
  for (const [i, url] of urls.entries()) results.push(await check(url, 'AB'[i]))
  return results
}

async function negative(base) {
  // Mutate only the response status, leaving the service and all request bodies intact.
  const proxy = createServer((req, res) => {
    const upstream = request(base + req.url, { method: req.method, headers: req.headers }, reply => {
      res.writeHead(reply.statusCode === 415 ? 200 : reply.statusCode, reply.headers)
      reply.pipe(res)
    })
    upstream.on('error', () => res.destroy())
    req.pipe(upstream)
  })
  proxy.listen(0, '127.0.0.1')
  await once(proxy, 'listening')
  try {
    const broken = 'http://127.0.0.1:' + proxy.address().port
    const mixed = await compare([broken, base])
    const both = await compare([broken, broken])
    const caught = list => list.length === 1 && list[0].name === mutation &&
      list[0].reason === 'Expected HTTP 415, received 200'
    expect(caught(mixed[0]) && !mixed[1].length && both.every(caught), 'Unexpected fault control outcome')
    console.log('CONTROL PASS · Both single and paired faults detected. FAIL lines were expected.')
  } finally {
    proxy.close()
    proxy.closeAllConnections()
  }
}

async function main() {
  if (args.length && !control) {
    expect(args.length <= 2, 'Supply at most two endpoints')
    const urls = args.map(local)
    if ((await compare(urls)).some(f => f.length)) process.exitCode = 1
    return
  }
  const child = spawn(process.execPath, [fileURLToPath(new URL('../src/server.js', import.meta.url))], {
    env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'],
  })
  const lines = createInterface({ input: child.stdout })
  try {
    const [url] = await Promise.race([
      once(lines, 'line', { signal: AbortSignal.timeout(5000) }),
      once(child, 'exit').then(() => { throw new Error('Startup failed. Check loopback permissions') }),
    ])
    const base = local(url)
    if (control) await negative(base)
    else if ((await check(base, 'A')).length) process.exitCode = 1
  } finally {
    lines.close()
    child.kill()
  }
}

main().catch(error => {
  console.error('QA incomplete · ' + error.message)
  process.exitCode = 2
})
