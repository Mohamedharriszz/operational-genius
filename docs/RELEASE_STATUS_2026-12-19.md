# Release status and evidence — 2026-12-19

## Final release snapshot

**Project:** Operational Genius  
**Repository:** https://github.com/Mohamedharriszz/operational-genius  
**Live frontend:** https://operational-genius.vercel.app/  
**Reviewer login:** https://operational-genius.vercel.app/login  
**Backend:** https://operational-genius.onrender.com/  
**API contract:** https://operational-genius.onrender.com/openapi.json  
**Swagger UI:** https://operational-genius.onrender.com/docs

**Release decision:** PASS for portfolio/demo release. This is not a production logistics certification.

## Repository and deployment identity

- GitHub repository is public, active, and uses `main` as its default branch.
- Latest checked `main` commit before this evidence refresh: `e60ea724eecea88d235b415dd16ec8f549ed8201`.
- PR #21 (Stage 35 release evidence refresh) is merged; no open pull requests were returned by the repository query.
- GitHub Actions latest frontend-quality run #178 completed successfully for frontend commit `bd59ae1f73bf3511341a098f33362351bae1e088`. Earlier run #177 also succeeded. Two earlier failed runs (#174/#175) were superseded by successful runs #176/#177 and #178.
- Vercel production deployment `dpl_5Kd4FpyJyQQA8BXLnuLchPHji6fP` is **READY**, has no alias error, and owns `operational-genius.vercel.app`. The live frontend source commit is `bd59ae1f73bf3511341a098f33362351bae1e088`.
- Render service `operational-genius` is active and not suspended. Latest live backend deployment `dep-dcj7g0rtqb8s73bi7q8g` is **live**, from commit `085ca2dd2fd9b327b3000d15809bd7948b5bb13f`. Render root directory is `backend`, branch is `main`, and the configured health endpoint responds successfully.
- The GitHub documentation commits after the deployed application commits do not change the live application code. Frontend and backend deployed SHAs are intentionally recorded separately from GitHub's latest documentation-only `main` commit.
- The stale Stage 35 working branch is not required for release: PR #21 is already merged, and `main` contains the merged evidence update. No open PR remains.

## Public read-only production smoke checks

Checked 2026-12-19. No records were created, edited, or deleted.

| Surface / endpoint | Result | Evidence |
|---|---|---|
| Frontend homepage | PASS | HTTP 200; dashboard content rendered |
| Frontend `/api/dashboard` | PASS | HTTP 200; five shipment records returned |
| Backend `/health` | PASS | HTTP 200; healthy |
| Backend `/api/v1/agents/status` | PASS | HTTP 200; LangGraph available; human approval required; automatic execution false; Gemini disabled/not configured |
| Backend `/api/v1/observability/health` | PASS | HTTP 200; healthy |
| Backend `/api/v1/observability/readiness` | PASS | HTTP 200; ready; monitoring active |
| Backend `/api/v1/integrations` | PASS | HTTP 200; integration registry returned |
| Backend OpenAPI `/openapi.json` | PASS | HTTP 200; OpenAPI 3.1.0 contract available |
| Reviewer-only backend knowledge and incident routes without credentials | PASS (expected rejection) | HTTP 401 |
| Reviewer-only frontend incident and knowledge-health proxies without session | PASS (expected rejection) | HTTP 401; `REVIEWER_AUTH_REQUIRED` |

The demo shipment summary is consistent: 5 total = 2 in transit + 2 delayed + 1 delivered.

## Authenticated UI evidence — user-confirmed

The project owner successfully signed in using the official reviewer login and personally inspected the following authenticated screens. The screenshots are retained by the owner and were not uploaded to this repository because of the conversation upload limit; these checks are therefore recorded as **user-confirmed screenshot evidence**, not as image files independently archived by this audit.

| Authenticated surface | Result | User-confirmed evidence |
|---|---|---|
| Integrations | PASS | Healthy 8/8, unavailable 0; operational DB has 5 shipment records; weather and OSRM route checks; LangGraph available with approval gate; knowledge retrieval indexed (2 documents / 2 chunks); observability and provider telemetry available |
| Analytics | PASS | 5 shipments; 1 delivered, 2 delayed, 2 in transit; 2 high-severity incidents; 439 API requests; 0 server errors; 0.00% server error rate; average latency 91.3 ms |
| AI Operations | PASS | Five-agent investigation completed for OG-1005; HIGH risk; two BM25 evidence chunks; carrier strategy and customer draft prepared; customer message not sent; supervisor retained human-approval requirement |
| Approvals and audit | PASS | Approval request #5 created as pending; audit event recorded; pending request visible; no decision was made on request #5 |
| Executions | PASS | One historical simulation execution only: Execution #1 linked to Approval #1; succeeded in simulation mode. Approval #5 did not automatically execute |

Reviewer authentication configuration key names were confirmed present in both Vercel and Render settings. Secret values were not read, compared, or disclosed; exact secret parity is not claimed.

## Safety and security verification

- Anonymous access to reviewer-protected backend routes and same-origin frontend proxy routes is rejected with HTTP 401.
- Authenticated reviewer pages load and were checked by the project owner.
- Creating approval request #5 did not trigger execution. Execution remains a separate controlled step and requires an eligible approved request.
- No approval or rejection was submitted for request #5 during this final audit.
- No credentials, OTPs, or private reviewer tokens were requested or submitted in chat.
- No production records or integration settings were changed during the final audit.
- No penetration test, load test, or concurrency certification is claimed.

## Portfolio documentation and release work

- README links to the portfolio case study, recruiter demo guide, OpenAPI reference, and release evidence.
- Architecture, API/data notes, security model, operations workflow validation, pilot readiness, demo runbook, reviewer authentication, and release checklist documents are present.
- PR #18 added recruiter demo guide and evidence checklist.
- PR #19 fixed authenticated Analytics incident reads and Knowledge Retrieval health proxy handling.
- PR #20 added the OpenAPI endpoint inventory and release evidence documentation.
- PR #21 refreshed Stage 35 release evidence and is merged.
- OpenAPI 3.1.0 definition was reviewed: 30 paths, 39 operations, 13 reusable schemas.
- README and docs explicitly disclose simulated shipment/incident data, simulation-only carrier/customer actions, no live carrier/ERP integration, and no production SLA.

## Known limitations — disclose in portfolio and interviews

- Shipment and incident records are simulated.
- Carrier notifications and operations escalations are simulation-only; no real carrier or ERP is contacted.
- Weather and geocoding use Open-Meteo; routing uses public OSRM estimates, not guaranteed live traffic or a contracted SLA.
- Knowledge retrieval uses BM25 lexical retrieval, not semantic vector retrieval.
- Gemini is disabled/not configured; the workflow must not be described as depending on a live Gemini model.
- AI/provider counters are process-local and reset on restart; database-backed API request metrics have a 30-day retention window.
- No penetration test, load test, concurrency certification, production SLA, or real-world pilot certification is claimed.

## Final release checklist

- [x] GitHub repository public; latest `main` and merged PR state checked.
- [x] No open pull requests.
- [x] Latest relevant GitHub frontend-quality workflow passed.
- [x] Vercel production deployment READY and production alias verified.
- [x] Render backend service active; latest deployment live.
- [x] Public frontend and backend health/API smoke checks passed.
- [x] Anonymous reviewer-only route protection returned expected 401 responses.
- [x] Owner-confirmed authenticated Integrations, Analytics, AI Operations, Approvals, and Executions screens passed.
- [x] Human approval and execution separation verified; pending approval #5 was not executed.
- [x] Reviewer configuration key presence checked without reading secret values.
- [x] Portfolio documentation and known limitations recorded.
- [x] Owner retains original screenshots; upload to repository is not required for this release decision.

**Final status: RELEASE-READY FOR PORTFOLIO DEMONSTRATION.** This status does not authorize live operational use, real customer data, or real-world carrier actions.

