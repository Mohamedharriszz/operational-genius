# Architecture

## System boundary

Operational Genius is a modular demo application. The browser UI calls a FastAPI service; the API coordinates data access, specialist agents, knowledge retrieval, approval checks, and observability.

## Components

1. **Next.js workspace** — overview, shipments, AI operations, Agent Studio, analytics, and approval pages.
2. **FastAPI API** — REST endpoints, request validation, reviewer authentication, and integration adapters.
3. **SQLAlchemy persistence** — SQLite fallback for local development and PostgreSQL when `DATABASE_URL` is configured.
4. **Agent workflow** — sequential LangGraph nodes: risk → policy → carrier → customer communication → supervisor.
5. **Knowledge retrieval** — PDF/TXT/Markdown extraction, chunking, metadata, and BM25 lexical search. It is retrieval, not a vector embedding or semantic model.
6. **Approval and execution** — approval requests and audit records persist; execution is allow-listed and simulation-only.
7. **Observability** — request route templates, status codes, and latency are persisted; AI and provider counters are process-local.
8. **Public data providers** — Open-Meteo for weather/geocoding and OSRM for public route estimates.

## Main investigation flow

```text
Reviewer enters token
        |
Select shipment + concern
        |
POST /api/v1/multi-agent/investigate
        |
Reviewer token verified
        |
Shipment loaded from database
        |
Risk agent
   -> Policy retrieval
   -> Carrier recommendations
   -> Customer message draft
   -> Supervisor summary
        |
Report returned to Agent Studio
        |
No real-world action is executed
        |
Separate approval workflow required for demo execution
```

## Data and trust boundaries

- Shipment and incident records are clearly identified demo data.
- Public provider responses are external and can be unavailable, delayed, or rate-limited.
- Uploaded knowledge documents are reviewer-only and stored in the configured knowledge directory. Do not upload confidential or personal records to a public demo.
- Reviewer credentials are accepted through request headers and compared using constant-time comparison.
- Webhook senders must supply a provider-specific shared token. Webhook event listing requires reviewer authentication.
- Secrets must be configured on the server and must not be placed in source control or `NEXT_PUBLIC_*` variables.

## Known operational limits

- The public OSRM endpoint is a development/demo service without a production SLA.
- AI/provider in-memory counters reset when the process restarts.
- SQLite durability depends on the host filesystem. A successful database connection does not prove backup or failover readiness.
- Uploaded-document indexing is a local file/index workflow, not a multi-tenant document service.
- The five-agent workflow is sequential and synchronous; it is not a background autonomous coding agent.
