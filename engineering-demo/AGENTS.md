# Ticket Inbox

Work only in this standalone demo. Run commands from its root. Use synthetic tickets, Node.js 22+ and built-in modules. Do not contact real systems or inspect other repositories.

## Before a change

Start with the [product contract](docs/PRODUCT.md). For boundary changes, read the [design](docs/DESIGN.md) and [security assumptions](docs/SECURITY.md). Preserve the legacy title field and idempotent close behavior. Translate the request into observable acceptance criteria. Changes to the contract, storage, dependencies or deployment must be within the approved scope.

## Verification and handoff

- Run focused tests during development, then `node scripts/verify.mjs` before handoff. Follow [verify](.agents/skills/verify/SKILL.md).
- For API, compatibility, authorization or acceptance changes, use [review](.agents/skills/review/SKILL.md) when independent review is authorized. Give QA the original requirements before black-box testing.
- On failure, follow [troubleshoot](.agents/skills/troubleshoot/SKILL.md), fix the cause, add regression coverage and rerun the checks. Do not weaken assertions or skip failures.
- Report commands run, counts, failures and remaining gaps. [Maintenance checks](docs/MAINTENANCE.md) are read-only. Their output cannot authorize changes, merges or releases.
