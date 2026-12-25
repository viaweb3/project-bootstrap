import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const file = fileURLToPath(import.meta.url)
const root = dirname(dirname(file))
const modes = ['brief', 'ci', 'flaky', 'docs', 'cleanup', 'performance']

function inventory(dir = '') {
  const files = []
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (['.git', 'node_modules', 'coverage', 'dist'].includes(entry.name)) continue
    const name = posix.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...inventory(name))
    if (entry.isFile()) files.push(name)
  }
  return files.sort()
}

export function checkLinks(docs, files) {
  const broken = []
  let checked = 0
  for (const [name, markdown] of docs) {
    const body = markdown.replace(/^```[^]*?^```.*$/gm, '').replace(/`[^`\n]+`/g, '')
    for (const [, link] of body.matchAll(/\]\(([^\s)]+)\)/g)) {
      const target = link.split(/[?#]/)[0]
      if (!target || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(target)) continue
      checked++
      let path
      try { path = posix.join(posix.dirname(name), decodeURIComponent(target)) } catch {}
      if (!path || target.startsWith('/') || !files.has(path)) broken.push({ file: name, link: target })
    }
  }
  if (!checked) return { status: 'error', reason: 'No local links to check', checked, broken }
  return { status: broken.length ? 'fail' : 'pass', checked, broken }
}

export function cleanup(sources) {
  const entry = 'src/server.js'
  if (!sources.has(entry)) return { status: 'fail', reason: 'Missing entry point src/server.js' }
  const seen = new Set([entry])
  for (const name of seen) {
    const imports = /\b(?:import\s*(?:[^'"\n]*?\sfrom\s*)?|export\s+[^'"\n]*?\sfrom\s*)['"](\.[^'"]+)['"]/g
    for (const [, specifier] of sources.get(name).matchAll(imports)) {
      const target = posix.join(posix.dirname(name), specifier)
      if (sources.has(target)) seen.add(target)
    }
  }
  const candidates = [...sources.keys()].filter(name => !seen.has(name))
  return { status: candidates.length ? 'review' : 'pass', entry, candidates }
}

function runTests(tests) {
  if (!tests.length) return { status: 'error', reason: 'No tests/*.test.mjs found' }
  const start = performance.now()
  const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...tests], {
    cwd: root, timeout: 30_000, encoding: 'utf8'
  })
  const ms = Math.round(performance.now() - start)
  if (run.error || run.signal) return { status: 'error', reason: run.error?.code ?? run.signal, ms }
  return parseRun(run.stdout, run.status, ms)
}

export function parseRun(output, exitCode, ms) {
  const rows = [...output.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)]
  const counts = Object.fromEntries(rows.map(([, key, value]) => [key, Number(value)]))
  const { tests, pass, fail, cancelled, skipped, todo } = counts
  if (rows.length !== 6 || !tests || tests !== pass + fail + cancelled + skipped + todo)
    return { status: 'error', reason: 'Empty or incomplete test summary', ...counts, ms }
  if (counts.fail && /listen (EPERM|EACCES): .*127\.0\.0\.1/.test(output))
    return { status: 'error', reason: 'Loopback listener denied', ...counts, ms }
  if (cancelled || skipped || todo)
    return { status: 'error', reason: 'Cancelled, skipped or pending tests', ...counts, ms }
  return { status: exitCode || counts.fail ? 'fail' : 'pass', ...counts, ms }
}

export function summarize(runs) {
  const outcomes = new Set(runs.map(run => run.status))
  const status = outcomes.has('error') ? 'error' : outcomes.has('fail') ? 'fail' : 'pass'
  const variation = status === 'error' ? 'inconclusive' : outcomes.size > 1 ? 'mixed' : 'consistent'
  const times = runs.map(run => run.ms).sort((a, b) => a - b)
  return {
    flaky: { status, variation, runs },
    performance: {
      status, metric: 'local-test-suite-wall-ms', samples: runs.length,
      medianMs: status === 'pass' ? times[Math.floor(times.length / 2)] : null,
      history: 'unavailable'
    }
  }
}

function report(mode) {
  const files = inventory()
  const tests = files.filter(f => /^tests\/[^/]+\.test\.mjs$/.test(f))
  const read = filter => new Map(files.filter(filter).map(name => [name, readFileSync(join(root, name), 'utf8')]))
  const wants = name => mode === 'all' || mode === name
  const result = {}
  const repeats = wants('flaky') || wants('performance')
  const runs = Array.from({ length: repeats ? 3 : wants('ci') || wants('brief') ? 1 : 0 }, () => runTests(tests))
  if (wants('brief') || wants('docs')) {
    const docs = read(f => f.endsWith('.md'))
    const links = checkLinks(docs, new Set(files))
    if (wants('brief')) {
      const pending = [...docs].flatMap(([name, text]) => text.split('\n').flatMap((line, i) =>
        /^\s*[-*] \[ \] /.test(line) ? [name + '#' + (i + 1)] : []))
      result.brief = {
        status: runs[0].status !== 'pass' ? runs[0].status : links.status !== 'pass' ? links.status : pending.length ? 'review' : 'pass',
        testFiles: tests.length, local: runs[0], checkedLinks: links.checked, brokenLinks: links.broken.length, pending,
        scope: 'Local tree only, no external issue queue'
      }
    }
    if (wants('docs')) result.docs = links
  }
  if (wants('ci')) result.ci = { status: runs[0].status, remoteCI: 'unavailable', local: runs[0] }
  if (wants('cleanup')) result.cleanup = cleanup(read(f => /^src\/.*\.m?js$/.test(f)))
  if (repeats) {
    const summary = summarize(runs)
    if (wants('flaky')) result.flaky = summary.flaky
    if (wants('performance')) result.performance = summary.performance
  }
  return result
}

if (process.argv[1] && resolve(process.argv[1]) === file) {
  const [mode, format, ...extra] = process.argv.slice(2)
  if (![...modes, 'all'].includes(mode) || (format && format !== '--json') || extra.length) {
    console.error('Usage: node scripts/maintain.mjs <' + [...modes, 'all'].join('|') + '> [--json]')
    process.exitCode = 2
  } else {
    const results = report(mode)
    if (format) console.log(JSON.stringify(results))
    else for (const [key, item] of Object.entries(results)) console.log(key, JSON.stringify(item, null, 2))
    if (Object.values(results).some(item => item.status !== 'pass')) process.exitCode = 1
  }
}
