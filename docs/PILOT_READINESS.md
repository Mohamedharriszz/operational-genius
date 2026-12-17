# Pilot readiness assessment

## Current assessment

**Status: controlled demo / pre-pilot. Not ready for unsupervised production use.**

The project demonstrates the core workflow and safeguards, but a real business pilot requires additional operational and data controls.

## Ready for a supervised demonstration

- [x] Shipment and incident demo data clearly labelled.
- [x] Weather/geocoding and route estimates identified by source and limitations.
- [x] Multi-agent recommendations separated from execution.
- [x] Reviewer authentication on private operations.
- [x] Approval and audit workflow.
- [x] Simulation-only execution with allow-listed actions.
- [x] Knowledge upload size/type controls and reviewer checks.
- [x] Authenticated demo webhook receiver.
- [x] Backend regression suite and frontend lint/build CI.
- [x] Documented setup, security model, and demo runbook.

## Required before a real pilot

- [ ] Written pilot scope, business owner, operator roles, and acceptance criteria.
- [ ] Approved source and data-sharing agreement for shipment records.
- [ ] Tenant isolation and production identity provider / role-based access.
- [ ] Secret management, rotation, and audit of access.
- [ ] Persistent object storage and malware/content scanning for uploads.
- [ ] Database backups with a tested restore procedure and retention policy.
- [ ] Webhook signature scheme with timestamp/replay protection, provider key rotation, and idempotency.
- [ ] Rate limiting, request quotas, and abuse protection.
- [ ] Human-in-the-loop operational policy, escalation path, and rollback procedure.
- [ ] Real carrier/ERP integration contract and sandbox certification.
- [ ] End-to-end tests against provider sandboxes.
- [ ] Monitoring alert thresholds, incident response, and support ownership.
- [ ] Privacy review, data retention/deletion policy, and security review.
- [ ] Load/performance testing and availability target.
- [ ] Production deployment approval and change window.

## Pilot acceptance criteria to define

- Data import completeness and reconciliation accuracy.
- Shipment risk precision/recall against reviewed examples.
- Evidence relevance and citation correctness.
- Human approval turnaround and rejection handling.
- No unauthorized or duplicate execution.
- Recovery behavior for API/provider/database failures.
- Audit completeness and traceability.

Do not use live customer or carrier data until the above controls are reviewed and approved.
