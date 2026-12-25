---
name: verify
description: Verify Ticket Inbox API changes, legacy compatibility and maintenance checks with disposable local instances and fault controls.
---
From the demo root, read docs/PRODUCT.md and identify the changed input, expected response and behavior to preserve.

1. Confirm Node.js 22+ with `node --version`. Run `node scripts/verify.mjs` for regression tests, reporter tests, independent HTTP acceptance, fault controls and documentation links.
2. Check the exit status and actual counts. During fault injection, expect failure for the faulty build and both faulty copies. The final control must pass. For a documentation-only check run `node scripts/maintain.mjs docs`.
3. Use troubleshoot on failure. Rerun the affected case and full verification after fixing the cause. Report limitations. If loopback is blocked, do not substitute a running business service.
