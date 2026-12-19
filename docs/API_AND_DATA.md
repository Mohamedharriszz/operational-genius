# API and data notes

For the complete deployed OpenAPI 3.1.0 endpoint inventory, authentication map, request schemas, and contract follow-ups, see the [OpenAPI reference](OPENAPI_REFERENCE.md). The live contract is available at https://operational-genius.onrender.com/openapi.json.

## Public demo endpoints

| Endpoint | Purpose |
|---|---|
| `GET /health` | API health |
| `GET /api/v1/shipments` | Demo shipment list |
| `GET /api/v1/shipments/summary` | Shipment summary |
| `GET /api/v1/incidents` | Demo incident register |
| `GET /api/v1/integrations` | Integration catalogue |
| `GET /api/v1/integrations/weather` | Open-Meteo weather |
| `GET /api/v1/integrations/locations/search` | Open-Meteo geocoding |
| `GET /api/v1/integrations/routes` | OSRM route estimate |

## Reviewer-protected endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/shipments/{shipment_id}/detail` | Shipment detail |
| `GET /api/v1/incidents/{incident_key}/history` | Incident history |
| `PATCH /api/v1/incidents/{incident_key}/status` | Reviewer incident update |
| `GET /api/v1/approvals/requests` | List approval requests |
| `POST /api/v1/approvals/requests/{approval_id}/decision` | Approve/reject with comment |
| `GET /api/v1/approvals/audit` | Audit events |
| `POST /api/v1/execution/approvals/{approval_id}/execute` | Simulation-only execution |
| `GET /api/v1/execution/status` | Execution records |
| `GET /api/v1/knowledge/status` | Private knowledge metadata |
| `POST /api/v1/knowledge/ingest` | Upload PDF/TXT/Markdown |
| `POST /api/v1/knowledge/search` | BM25 retrieval |
| `POST /api/v1/knowledge/investigate/{shipment_id}` | Shipment policy retrieval |
| `POST /api/v1/multi-agent/investigate` | Five-agent investigation |
| `GET /api/v1/integrations/webhooks/events` | Private webhook event listing |

All protected endpoints require `X-Demo-Reviewer-Token`.

## Data classification

| Data | Source | Reality |
|---|---|---|
| Shipment and incident records | Demo dataset / database | Simulated |
| Overview KPI cards | Demo values | Illustrative, not measured |
| Weather | Open-Meteo | Live public API data |
| Geocoding | Open-Meteo | Live public API data |
| Route estimate | Public OSRM service | Live estimate, not live traffic |
| Policy evidence | Uploaded and bundled documents | Local knowledge base |
| Agent recommendations | LangGraph workflow | Generated analysis; human review required |
| Carrier/customer execution | Demo execution engine | Simulated only |
| API request telemetry | Database | Persisted, 30-day retention |
| AI/provider counters | Process memory | Resets on restart |

## Error behavior

- 401: missing or invalid reviewer credential.
- 403: approval/action policy does not permit execution.
- 413: upload or webhook payload exceeds configured limit.
- 503: required reviewer/webhook configuration missing or dependency unavailable.
- 502/504: external provider failure/timeout.
