# Security model and controls

## Authentication

The `X-Demo-Reviewer-Token` header protects private operations. The server reads `DEMO_REVIEWER_TOKEN` from trusted environment configuration and uses constant-time comparison. If no token is configured, protected operations fail closed with HTTP 503; missing or invalid credentials return HTTP 401.

Protected surfaces include:
- Shipment detail and reviewer incident updates/history.
- Approval request listing, decisions, audit, and execution.
- Knowledge index status, ingestion, search, and shipment investigation.
- Multi-agent shipment investigation.
- Webhook event listing and execution status.

Public health and demo overview endpoints remain public by design. See the OpenAPI contract tests for the explicit operation list.

## Upload controls

- Only PDF, TXT, and Markdown extensions are accepted.
- Uploads are streamed in bounded chunks.
- The maximum document size is 15 MB.
- Stored names are sanitized and prefixed with random identifiers to prevent path traversal and overwrite collisions.
- Partial files are removed on rejected or failed ingestion.
- Parser errors are returned without internal exception details.

## Webhook controls

- Provider identifiers are restricted to a short alphanumeric/underscore/hyphen format.
- Each provider requires a provider-specific secret, e.g. `WEBHOOK_SECRET_CARRIER`.
- The sender passes that secret in `X-Webhook-Token`.
- Only JSON is accepted; payloads are limited to 1 MB.
- Event listing is reviewer-authenticated.
- The receiver is still a demonstration adapter, not a production-grade carrier integration.

## Execution safety

- The agent workflow produces recommendations and unsent customer drafts only.
- Demo execution accepts only allow-listed action types.
- An approval must exist and be approved.
- The requested action must match the approved intent.
- Execution results are labelled as simulation and recorded in the audit trail.
- No real carrier or customer notification is sent.

## Deployment hygiene

- Keep `DEMO_REVIEWER_TOKEN`, `WEBHOOK_SECRET_*`, and database credentials in host environment settings.
- Never commit `.env` files or place secrets in browser-exposed `NEXT_PUBLIC_*` variables.
- Keep CORS origins restricted to known frontend origins.
- Review CI results before merging.
- Treat CI success, merge status, and production deployment as separate states.

## Residual risks

This is a portfolio demo, not a production security certification. A real deployment still needs threat modelling, rate limiting, robust identity management, secret rotation, durable object storage, database backup/restore tests, webhook replay protection and signature rotation, tenant isolation, vulnerability scanning, and operational incident response.
