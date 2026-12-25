---
name: troubleshoot
description: Diagnose Ticket Inbox startup, loopback, compatibility, acceptance and maintenance report failures.
---
Record the smallest reproduction, exit code and sanitized error. Check the working directory and Node version.

- For EADDRINUSE, run `PORT=0 node src/server.js`. Stop that instance with Ctrl+C. Do not stop unrelated processes. For EPERM check loopback permissions.
- For creation failures, inspect media type, UTF-8 byte length, trimmed code point count and agreement between the two input aliases.
- Run `node scripts/acceptance.mjs`, then `node scripts/acceptance.mjs --control`. If a faulty build passes, investigate the tester first.
- Run `node scripts/maintain.mjs ci --json` for local evidence. Remote CI is unavailable.

Fix the authorized cause, add regression coverage and rerun verify. Leave other projects and external configuration untouched.
