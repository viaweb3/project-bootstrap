# Independent HTTP acceptance

Run with Node.js 22+ against disposable test instances only. The tester creates and closes tickets using HTTP without importing application code.

```sh
node scripts/acceptance.mjs
node scripts/acceptance.mjs --control
```

The default run starts and stops a temporary instance. Expect A PASS 10/10. The control changes a 415 response to 200 through a local proxy. It requires that exact failure for one faulty build paired with a good build, then for both copies of the faulty build. Expected FAIL lines end with CONTROL PASS.

## What the tester observes

The ten cases cover creation and repeated closure, legacy field handling and ticket isolation, conflicting fields, blank or invalid fields, Unicode boundaries, malformed JSON, media type, body size, invalid close requests and missing tickets.

For rejected creation, the tester creates a marker first and checks that the next ID returns 404 after a 400, 413 or 415. Rejected closure must also preserve the original state. This requires consecutive IDs and exclusive access. For random IDs, use a test identifier or compare record counts instead.

## Blind comparison

A coordinator starts each build with `PORT=0 node src/server.js`, randomizes the order and keeps the mapping private. Give the tester the original requirements and two anonymous addresses. Substitute the actual printed ports below.

```sh
node scripts/acceptance.mjs http://127.0.0.1:3101 http://127.0.0.1:3102
```

One address also works. Record both results before revealing the mapping. Both may pass or both may fail. Stop manually started servers with Ctrl+C. The tester does not randomize endpoints.

Exit 0 means all requested builds passed or the control caught the expected faults. Exit 1 means a behavioral or connection failure. Exit 2 means invalid arguments, a startup problem or an unexpected control outcome.

## Previously observed controls

On Node.js 26.15.1 two healthy processes passed 10/10 in either order. The 415 mutation produced 9/10 for the bad instance and 10/10 for the good instance. Two faulty copies both scored 9/10. Separate temporary proxies that created tickets despite 400, 413 or 415 errors scored 6/10, 9/10 and 9/10 respectively. Echoing the legacy field scored 9/10. Non-loopback endpoints were rejected before sending a request.

Only the 415 mutation is built into the control command. These checks do not cover authentication, persistence, load or any production system.
