# Maintenance reports

Run from the demo root. The checks print results, run local tests when needed and never create a schedule. Tests require permission to listen on loopback.

```sh
node scripts/maintain.mjs all
node scripts/maintain.mjs ci --json
```

Replace all with any mode below. Exit code 0 means the selected local checks passed. Code 1 means a failure, blocker or finding for review. Code 2 indicates invalid arguments.

| Mode | Suggested cadence | Evidence and limits |
| --- | --- | --- |
| brief | Weekdays | Local test results, broken links and unchecked Markdown tasks. No remote task queue |
| ci | Weekdays | One local suite. Remote CI remains unavailable even on success |
| flaky | Weekly | Three runs. Mixed outcomes flag instability. Consistent failures still fail |
| docs | Weekly | Checks relative Markdown file links. Skips external URLs, fragments and code examples. No links means insufficient evidence. Review contract drift separately |
| cleanup | Weekly | Follows single-line relative static imports and re-exports with extensions from src/server.js. Check dynamic imports and other entry points before acting on candidates |
| performance | Weekly | Median time for three passing suites including Node startup. No history or endpoint latency measurement |

The combined run reuses three samples, taking the first for brief and ci. Each business test run has a 30-second timeout. Empty, skipped, cancelled, pending or incomplete results cannot pass. Run `node --test scripts/maintain.test.mjs` to test the reporter itself.

For failures, run `node --test tests/*.test.mjs` with the same Node version and loopback permissions. Review candidates manually. Only compare results from comparable machines and suites. Reports never authorize code changes.
