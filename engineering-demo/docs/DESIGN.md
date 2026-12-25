# Design

The HTTP server binds to 127.0.0.1. Manual sessions default to port 3000. Tests request an ephemeral port.

Creation validates the media type, byte limit and fields before writing. Both legacy title and current summary become a single trimmed summary. The read and close paths only handle this canonical representation.

Each server owns an in-memory map. Tickets move from open to closed. Closing again leaves the state unchanged. Creation does not deduplicate retries.

Process-local state lets tests start independently without a database or credentials. Restarting loses data, and multiple instances cannot share it. Before introducing storage, decide how IDs, retries, concurrent updates and recovery should work.

Regression tests check supported paths. Independent HTTP tests check observable responses and side effects. The fault control checks the tester itself. Maintenance reports highlight issues for investigation.
