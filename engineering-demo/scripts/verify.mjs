import { parseRun } from './maintain.mjs'
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../', import.meta.url))
const suites = readdirSync(new URL('../tests/', import.meta.url))
  .filter(name => name.endsWith('.test.mjs')).sort().map(name => 'tests/' + name)
if (!suites.length) throw new Error('No business tests found')
for (const [label, args] of [
  ['Business regression', ['--test', '--test-reporter=tap', ...suites]],
  ['Maintenance regression', ['--test', '--test-reporter=tap', 'scripts/maintain.test.mjs']],
  ['Independent HTTP acceptance', ['scripts/acceptance.mjs']],
  ['Fault controls (expected failures)', ['scripts/acceptance.mjs', '--control']],
  ['Documentation links', ['scripts/maintain.mjs', 'docs', '--json']],
]) {
  console.log('\n▶ ' + label)
  const run = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 60000 })
  const output = run.stdout || ''
  const suite = args[0] === '--test'
  const counts = suite ? parseRun(output, run.status, 0) : null
  if (run.status !== 0 || (suite && counts.status !== 'pass')) {
    console.error(output, run.stderr, run.error?.message ?? '')
    console.error(label + ' failed or skipped tests. Verification stopped.')
    process.exit(1)
  }
  console.log(suite ? counts.pass + '/' + counts.tests + ' passed' : output.trim())
}
console.log('\nLocal verification passed')
