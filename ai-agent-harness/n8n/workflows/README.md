# n8n workflows

Export workflows from the running n8n instance (Workflow → Download) and
commit the JSON here, so workflow definitions are versioned alongside the
rest of the harness instead of only living in the n8n database.

Suggested naming: `<area>-<what-it-does>.json`, e.g. `sales-daily-report.json`,
`ops-invoice-ingest.json`.

Workflows that need to call the agent can POST to the orchestrator directly:

```
POST http://orchestrator:8000/chat
{ "user_id": "n8n:<workflow-name>", "text": "<prompt>" }
```

Using a `user_id` prefixed with `n8n:` keeps automation-triggered
conversations separate from real users in `long_term_memory` and
`agent_runs`, while still going through the same reasoning/tool-use path as
Telegram.
