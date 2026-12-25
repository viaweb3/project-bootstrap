# Security assumptions

Use synthetic data on a single machine. Do not expose the server through a LAN interface, tunnel, public proxy or production route. Other local processes can read and modify tickets. IDs are enumerable. There is no authentication, tenant isolation, audit log or rate limiting.

| Risk | Current behavior | Residual limitation |
| --- | --- | --- |
| Conflicting input | Reject mismatched fields | Text accuracy remains the caller's responsibility |
| Malformed or large requests | Enforce field and byte limits | Ticket count is unbounded. Stop the service after use |
| Retried close | Repeated closes preserve state | Duplicate creation is possible |
| Acceptance writes | Default to a temporary test instance | A supplied loopback port must belong to a disposable test instance |
| Maintenance tasks | Inspect only this tree and run local tests | Running tests executes code. Inspect entry points before reuse |

Keep customer data, keys and authentication headers out of fixtures and logs. Treat ticket text and tool output as untrusted data. Before sharing an instance, revisit identity, authorization, retention, quotas and log redaction.
