# Release status and evidence — 2026-12-19

## Current release snapshot

**Project:** Operational Genius  
**Repository:** https://github.com/Mohamedharriszz/operational-genius  
**Live frontend:** https://operational-genius.vercel.app/  
**Backend:** https://operational-genius.onrender.com/  
**API contract:** https://operational-genius.onrender.com/openapi.json  
**Swagger UI:** https://operational-genius.onrender.com/docs

## Verified repository and deployment state

- GitHub `main` includes the Stage 35 release-evidence refresh merge commit `f94d0899eec5684f6d2efad09ef9fa1c9e856ada` (PR #21), whose parent is documentation commit `ba12c6639eb6d0ebb6dae9c007311bdbabc002c9`.
- Vercel production deployment `dpl_5Kd4FpyJyQQA8BXLnuLchPHji6fP` is **READY** and owns the `operational-genius.vercel.app` production alias. Its frontend source commit is `bd59ae1f73bf3511341a098f33362351bae1e088`.
- Render service `operational-genius` is active. Its latest live backend deployment is `dep-dcj7g0rtqb8s73bi7q8g`, commit `085ca2dd2fd9b327b3000d15809bd7948b5bb13f`, status **live**.
- The GitHub commits `ba12c663` and `f94d089` change documentation only. The Vercel deployment query returned no deployment for that commit, and Render's backend root directory has not changed. The currently live frontend/backend commits are therefore recorded separately rather than incorrectly claiming both services run the GitHub documentation commit.
- PR #19 frontend-quality workflow run #177 completed successfully. The documentation-only `ba12c663` commit has no matching push-event workflow run in the queried workflow history.

## Read-only production smoke checks

Checked on 2026-12-19; no records were created, edited, or deleted.

| Surface / endpoint | Result | Evidence |
|---|---|---|
| Public frontend homepage | PASS | HTTP 200; page content rendered |
| Frontend `/api/dashboard` | PASS | HTTP 200; summary and five shipment records returned |
| Backend `/health` | PASS | HTTP 200; `status=healthy` |
| `/api/v1/shipments/summary` | PASS | HTTP 200; 5 total = 2 in transit + 2 delayed + 1 delivered |
| `/api/v1/agents/status` | PASS | HTTP 200; LangGraph available; human approval required; automatic execution false; Gemini not configured/disabled |
| `/api/v1/observability/health` | PASS | HTTP 200; healthy |
| `/api/v1/observability/readiness` | PASS | HTTP 200; ready; monitoring active |
| `/api/v1/integrations` | PASS | HTTP 200; six integration entries returned |
| Backend `/api/v1/knowledge/status` without reviewer credentials | PASS (expected rejection) | HTTP 401 |
| Backend `/api/v1/incidents` without reviewer credentials | PASS (expected rejection) | HTTP 401 |
| Frontend `/api/incidents` without reviewer session | PASS (expected rejection) | HTTP 401; `REVIEWER_AUTH_REQUIRED` |
| Frontend `/api/integration-health/knowledge` without reviewer session | PASS (expected rejection) | HTTP 401; `REVIEWER_AUTH_REQUIRED` |

The shipment summary is internally consistent: 2 + 2 + 1 = 5. The dashboard source computes each status share from the total and caps bar width at 100%; no data-integrity defect was established by the text-only scrape output.

## Authentication and security boundary

- Anonymous access to reviewer-only backend routes and same-origin frontend proxy routes is rejected with HTTP 401.
- Earlier browser checks confirmed anonymous visits to Analytics and Integrations are redirected to the reviewer login route.
- Successful reviewer login and authenticated Analytics / Knowledge Retrieval end-to-end checks remain **NOT VERIFIED** because the TinyFish secure profile setup handoff did not complete.
- Reviewer secret parity between Vercel and Render remains **NOT INDEPENDENTLY VERIFIED**. Secret values were not read or disclosed.
- No credentials, OTPs, or private reviewer tokens were submitted through this audit.
- No penetration test, load test, or concurrency certification is claimed.

## Release work completed

- PR #18 — recruiter demo guide and evidence checklist merged.
- PR #19 — Analytics incident reads use the authenticated same-origin proxy; Knowledge Retrieval health uses a server-side authenticated proxy; merged.
- PR #20 — OpenAPI endpoint inventory and release evidence documentation merged.
- Vercel production deployment for PR #19 is READY and owns the production alias.
- OpenAPI 3.1.0 definition reviewed: 30 paths, 39 operations, 13 reusable schemas.
- README links to the case study, recruiter guide, OpenAPI reference, and release evidence.
- Simulation-only execution and absence of live carrier/ERP integrations are documented.

## Remaining release gates

- [ ] Complete successful reviewer sign-in using a working secure browser profile or another approved private method.
- [ ] Verify authenticated Analytics and Knowledge Retrieval UI with a real reviewer session.
- [ ] Privately confirm required reviewer configuration exists in both Vercel and Render without exposing values.
- [ ] Capture genuine screenshots of authenticated screens for the recruiter evidence checklist.
- [ ] Re-run relevant checks after any resulting code or configuration changes.

## Scope and safety boundary

Shipment and incident records are simulated. Carrier/customer notifications and escalations remain simulation-only. There is no live carrier or ERP integration, no production SLA claim, and no completed penetration or load test. Do not enable live execution or use real customer data based on this portfolio release checklist alone.
