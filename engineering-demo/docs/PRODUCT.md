# Product contract

A support operator records a problem, reads it by ID and closes it. Older clients still send title. Network retries can deliver a close request twice.

| Scenario | Request | Expected result |
| --- | --- | --- |
| Create | POST /tickets with a JSON summary | 201 with a positive integer id, trimmed summary and open status |
| Legacy creation | Send title alone | Same response, with summary only and no title |
| Both fields | Send title and summary | Accept matching trimmed values. Reject conflicts with 400 |
| Read | GET /tickets/{id} | 200 with the same content and current status |
| Close | POST /tickets/{id}/close with an empty body | 200 with closed status. Repeating the request preserves content and status |
| Missing ticket | Read or close an unknown ID | 404 with a JSON error string |

Creation requires application/json and at most 8192 bytes. After trimming, the summary must contain 1 to 120 Unicode code points. Invalid JSON, wrong types, unknown fields, blank or overlong text return 400. Oversized requests return 413. Unsupported media types return 415. A rejected request must never create a ticket.

A nonempty close body returns 400 without changing state. Unsupported methods on known routes return 405. Each instance starts numbering at 1 and assigns consecutive IDs. Restarting discards all state. There are no accounts, listing, reopening, notifications or durable storage.
