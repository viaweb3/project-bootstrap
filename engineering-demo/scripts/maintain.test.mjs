import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkLinks, cleanup, summarize, parseRun } from './maintain.mjs'

test('reject empty or skipped suites and distinguish loopback failures', () => {
  assert.equal(parseRun('', 0, 10).status, 'error')
  assert.equal(parseRun('# tests 1\n# pass 0\n# fail 0\n# skipped 1', 0, 10).status, 'error')
  const failed = '# tests 1\n# pass 0\n# fail 1\n# skipped 0\n# todo 0\n# cancelled 0'
  assert.equal(parseRun(failed, 1, 10).status, 'fail')
  assert.equal(parseRun('listen EPERM: denied 127.0.0.1\n' + failed, 1, 10).status, 'error')
})

test('reject partial execution and inconsistent summaries', () => {
  const complete = '# tests 2\n# pass 2\n# fail 0\n# skipped 0\n# todo 0\n# cancelled 0'
  assert.equal(parseRun(complete, 0, 10).status, 'pass')
  for (const field of ['skipped', 'todo', 'cancelled']) {
    const partial = complete.replace('pass 2', 'pass 1').replace(field + ' 0', field + ' 1')
    assert.equal(parseRun(partial, 0, 10).status, 'error')
  }
  assert.equal(parseRun(complete.replace('pass 2', 'pass 1'), 0, 10).status, 'error')
  assert.equal(parseRun(complete.replace('# todo 0', ''), 0, 10).status, 'error')
  assert.equal(parseRun(complete + '\n# pass 2', 0, 10).status, 'error')
})

test('require at least one local link', () => {
  assert.equal(checkLinks(new Map(), new Set()).status, 'error')
  assert.equal(checkLinks(new Map([['a.md', '[see](https://example.org)']]), new Set()).status, 'error')
  assert.equal(checkLinks(new Map([['a.md', '[see](b.md)']]), new Set(['b.md'])).status, 'pass')
})

test('ignore code, fragments and external URLs', () => {
  const docs = new Map([['docs/A.md', [
    '[ok](../README.md#start) [lost](lost.md) [remote](https://example.org) [same](#x)',
    '`[code](fake.md)`', '```md', '[demo](demo.md)', '```'
  ].join('\n')]])
  assert.deepEqual(checkLinks(docs, new Set(['README.md'])), {
    status: 'fail', checked: 2, broken: [{ file: 'docs/A.md', link: 'lost.md' }]
  })
})

test('follow static imports and re-exports through cycles', () => {
  const graph = new Map([
    ['src/server.js', "import { a } from './lib/a.js'"],
    ['src/lib/a.js', "export { a } from '../b.js'"],
    ['src/b.js', "import './server.js'"],
    ['src/spare.js', '']
  ])
  assert.deepEqual(cleanup(graph).candidates, ['src/spare.js'])
  graph.delete('src/server.js')
  assert.equal(cleanup(graph).status, 'fail')
})

test('measure the median without claiming history', () => {
  const result = summarize([90, 10, 40].map(ms => ({ status: 'pass', ms })))
  assert.equal(result.performance.medianMs, 40)
  assert.equal(result.performance.history, 'unavailable')
  assert.equal(result.flaky.variation, 'consistent')
})

test('separate mixed outcomes from failures and blocked runs', () => {
  const pass = { status: 'pass', ms: 15 }
  const fail = { status: 'fail', ms: 5 }
  const mixed = summarize([pass, fail, pass])
  assert.equal(mixed.flaky.variation, 'mixed')
  assert.equal(mixed.performance.medianMs, null)
  assert.equal(summarize([fail, fail, fail]).flaky.status, 'fail')
  assert.equal(summarize([pass, fail, { status: 'error' }]).flaky.variation, 'inconclusive')
})
