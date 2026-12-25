---
name: review
description: Independently review Ticket Inbox behavior, API compatibility, tests and acceptance gaps without editing the implementation.
---
Start from the original request and docs/PRODUCT.md. List observable expectations before examining code. If there is no baseline, describe findings in the current snapshot without claiming a regression.

- Inspect alias handling, type and byte limits, state after rejection, repeated close and instance isolation. Compare risks with docs/SECURITY.md.
- Check assertions, failure exits and skipped cases. Independently verify evidence rather than relying on the author's conclusion.
- For authorized blind QA, provide only the requirements and anonymous test endpoints. See docs/ACCEPTANCE.md. Both may pass or fail.
- Report the triggering input, location, expected and actual outcomes, impact and smallest retest for each finding. Leave fixes to the implementer and verify before closure.
