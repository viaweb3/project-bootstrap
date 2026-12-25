# Ticket Inbox

A small HTTP service for practicing backward compatibility, independent acceptance testing and recurring maintenance. Use Node.js 22+ with no package installation. Open this directory as a separate workspace.

## Run the checks

```sh
node scripts/verify.mjs
node scripts/maintain.mjs all
node scripts/acceptance.mjs --control
```

The first command runs the full verification suite. The second runs six maintenance reports. The third isolates the fault detection exercise already included in verification. Expect FAIL lines during fault injection, followed by CONTROL PASS and exit code 0. Temporary servers shut down automatically.

## Try the API

Run `npm start` in one terminal. Use a second terminal for the following requests against a fresh instance. Stop the server with Ctrl+C.

```sh
curl -sS -H 'Content-Type: application/json' -d '{"title":"Printer offline"}' http://127.0.0.1:3000/tickets
curl -sS -X POST http://127.0.0.1:3000/tickets/1/close
curl -sS http://127.0.0.1:3000/tickets/1
```

The last response should contain the original text in summary and a closed status. Restarting the process clears all tickets.

## Try an agent

Open a new session in this directory and ask the following.

> Preserve old clients. Check what happens when title and summary disagree. Compare the implementation to the acceptance criteria. If already covered, leave the code unchanged. Run verify and report any gaps.

| Question | Read |
| --- | --- |
| Which behavior must stay stable? | [Product contract](docs/PRODUCT.md), [design](docs/DESIGN.md), [security](docs/SECURITY.md) |
| Which instructions apply? | [AGENTS.md](AGENTS.md) |
| How do I verify, review or diagnose a change? | [Verify](.agents/skills/verify/SKILL.md), [review](.agents/skills/review/SKILL.md), [troubleshoot](.agents/skills/troubleshoot/SKILL.md) |
| How do I compare anonymous builds? | [Acceptance](docs/ACCEPTANCE.md) |
| What do the six checks measure? | [Maintenance](docs/MAINTENANCE.md) |
| How do I adapt this to another project? | [Adoption](docs/ADOPTION.md) |

## Review and automation

For a small change, run the relevant tests. For a consequential change, establish acceptance criteria first. When authorized, let one reviewer inspect the code and a separate tester evaluate anonymous instances. Reproduce and fix failures before rerunning verification. State any unresolved blockers.

All checks run on demand. Scheduling is optional and device-specific. This project never creates or enables scheduled jobs, writes to a remote service or publishes changes.
