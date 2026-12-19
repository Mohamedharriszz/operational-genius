# OpenAPI reference and endpoint inventory

**Source of truth:** [Live OpenAPI JSON](https://operational-genius.onrender.com/openapi.json)  
**Interactive API explorer:** [Swagger UI](https://operational-genius.onrender.com/docs)  
**Snapshot reviewed:** 2026-12-19  
**Specification:** OpenAPI 3.1.0 · **API:** Operational Genius API · **Version:** 0.1.0

This document is a human-readable inventory of the deployed OpenAPI document. The live JSON is authoritative and may change independently of this snapshot.

## API overview

- Servers: `https://operational-genius.onrender.com` and `http://localhost:8000`.
- 30 unique paths and 39 operations: 24 GET, 12 POST, 1 PATCH.
- 24 operations declare reviewer authentication; 15 do not.
- Reviewer API key header: `X-Demo-Reviewer-Token`.
- Do not place reviewer credentials in browser code, public URLs, logs, screenshots, or repository files.

## Endpoint inventory

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/` | Public | API root metadata |
| GET | `/health` | Public | Basic health check |
| GET | `/api/v1/overview` | Public | Overview summary |
| POST | `/api/v1/auth/rate-limit/attempt` | Reviewer | Record a login rate-limit attempt |
| POST | `/api/v1/auth/rate-limit/clear` | Reviewer | Clear a login rate-limit key |
| GET | `/api/v1/shipments` | Public | List demo shipments; `limit` query parameter |
| GET | `/api/v1/shipments/summary` | Public | Shipment summary |
| GET | `/api/v1/shipments/{shipment_id}/detail` | Reviewer | Shipment detail |
| POST | `/api/v1/shipments/ingest` | Reviewer | Upload shipment CSV (`file`) |
| GET | `/api/v1/incidents` | Reviewer | List incidents |
| POST | `/api/v1/incidents` | Reviewer | Create incident |
| PATCH | `/api/v1/incidents/{incident_key}/status` | Reviewer | Update incident status |
| GET | `/api/v1/incidents/{incident_key}/history` | Reviewer | Incident history |
| GET | `/api/v1/integrations` | Public | Integration registry |
| GET | `/api/v1/integrations/weather` | Public | Weather lookup; latitude/longitude |
| GET | `/api/v1/integrations/locations/search` | Public | Location geocoding; required name |
| GET | `/api/v1/integrations/routes` | Public | Route estimate; start/end coordinates |
| POST | `/api/v1/integrations/webhooks/{provider}` | No OpenAPI security declared | Provider webhook receiver; implementation must enforce provider validation |
| GET | `/api/v1/integrations/webhooks/events` | Reviewer | List webhook events |
| GET | `/api/v1/agents/status` | Public | Agent runtime status |
| POST | `/api/v1/agents/investigate` | Reviewer | Single-agent investigation |
| GET | `/api/v1/knowledge/status` | Reviewer | Knowledge index status |
| POST | `/api/v1/knowledge/ingest` | Reviewer | Upload knowledge document |
| POST | `/api/v1/knowledge/search` | Reviewer | BM25 knowledge search |
| POST | `/api/v1/knowledge/investigate/{shipment_id}` | Reviewer | Shipment policy investigation |
| GET | `/api/v1/multi-agent/status` | Public | Multi-agent workflow status |
| POST | `/api/v1/multi-agent/investigate` | Reviewer | Five-role investigation |
| POST | `/api/v1/approvals/requests` | Reviewer | Create approval request |
| GET | `/api/v1/approvals/requests` | Reviewer | List approval requests; status filter |
| POST | `/api/v1/approvals/requests/{approval_id}/decision` | Reviewer | Approve/reject with comment |
| GET | `/api/v1/approvals/audit` | Reviewer | Approval audit events |
| POST | `/api/v1/execution/approvals/{approval_id}/execute` | Reviewer | Execute an allow-listed simulation action |
| GET | `/api/v1/execution/status` | Reviewer | Execution status/records |
| GET | `/api/v1/observability/health` | Public | Observability health |
| GET | `/api/v1/observability/readiness` | Public | Readiness check |
| GET | `/api/v1/observability/metrics` | Public | Metrics snapshot |
| GET | `/api/v1/observability/metrics/history` | Public | Metrics history; days 1–30 |
| GET | `/api/v1/observability/providers` | Public | Provider telemetry |
| GET | `/api/v1/observability/storage` | Public | Sanitized storage status |

### Access interpretation

“Reviewer” means the OpenAPI operation declares the `ReviewerToken` API-key security scheme. The webhook receiver is the one notable exception: the OpenAPI document does not declare an operation-level security requirement for it. This is not, by itself, proof of an exploitable vulnerability; confirm the implementation's provider-specific signature/token checks and keep the OpenAPI contract aligned with the actual policy.

## Reusable request schemas

| Schema | Fields / constraints |
|---|---|
| `ApprovalCreate` | Required `shipment_id` (1–150 chars), `requested_action` (3–2000); optional `rationale` (max 3000, default empty) |
| `ApprovalDecision` | Required `decision` enum `approved`/`rejected`; required `comment` (1–2000) |
| `Body_ingest_csv_api_v1_shipments_ingest_post` | Required multipart binary `file` |
| `Body_upload_knowledge_document_api_v1_knowledge_ingest_post` | Required multipart binary `file` |
| `ExecuteRequest` | `action_type` enum `notify_carrier`/`escalate_operations` |
| `HTTPValidationError` | `detail` array of `ValidationError` |
| `IncidentCreate` | Required `title` (3–250); `severity` low/medium/high (default medium); optional description (max 5000) and nullable shipment_id (max 150) |
| `IncidentStatusUpdate` | Required status enum new/open/investigating/resolved and comment (1–1000) |
| `InvestigationRequest` | Required shipment_id; optional nullable concern (default empty) |
| `KnowledgeQuery` | Required query (3–2000); top_k integer 1–10 (default 5) |
| `LoginRateLimitKey` | Required client_key matching `^[a-f0-9]{64}$` |
| `MultiAgentRequest` | Required shipment_id (1–100); optional concern (max 1000, default empty) |
| `ValidationError` | Validation location, message, type, input, and optional context |

## Response and error contract

- Validation failures use HTTP 422 and the reusable `HTTPValidationError` shape.
- Protected routes can return 401 for missing/invalid reviewer credentials.
- Depending on the operation, documented errors include 403, 404, 409, 500, and 503.
- Several successful 200 responses do not declare concrete response schemas in the current OpenAPI document. This weakens generated clients and contract tests; add explicit Pydantic response models and examples in a future API-contract hardening change.

## Safe inspection workflow

1. Read the live JSON or Swagger UI.
2. Use only GET endpoints for read-only smoke checks.
3. Do not call approval-decision, execution, ingestion, incident-write, rate-limit mutation, or webhook POST/PATCH routes during a read-only audit.
4. Test protected routes with invalid/missing credentials only when validating rejection behavior. Never share valid reviewer credentials in chat.
5. Keep simulation-only execution clearly labelled; never imply that a demo action contacted a real carrier.

## Known API contract follow-ups

- Add explicit response models for successful operations that currently have empty/untyped response schemas.
- Add representative request/response examples and stable error models.
- Document webhook authentication requirements directly in OpenAPI after verifying the implementation's exact provider validation behavior.
- Add contract tests that compare representative live responses with the declared schemas.
