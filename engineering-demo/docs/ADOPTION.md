# Adoption guide

Choose a reproducible compatibility issue. Use it to verify the workflow in a new project.

1. Map existing project rules, build commands and docs. Preserve ownership and link to material already maintained elsewhere.
2. Record a sanitized example with inputs, expected output, retry behavior and state after failure. Separate approved exceptions from open questions.
3. Replace demo commands with the project's own tests. Check prerequisites, isolation, exit codes, executed counts and cleanup. Report missing environments.
4. Inject a known failure into a temporary instance. Confirm that one faulty instance and two faulty instances are both detected. Repeat with the fix and retain regression coverage.
5. Run maintenance reports manually before scheduling them. Choose authorized data sources, establish meaningful baselines and agree on thresholds and ownership.
6. In a new session for each client, check the verification command, compatibility requirements and forbidden actions. Run the same local acceptance check. Investigate workspace roots, trust and version differences if discovery fails.

A handoff should state what changed, what ran, what failed, what remains unverified and which decisions are pending. Never use the demo's passing tests as acceptance evidence for a different project.
