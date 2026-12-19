# Release status and evidence — 2026-12-19

## Current release snapshot

**Project:** Operational Genius  
**Repository:** https://github.com/Mohamedharriszz/operational-genius  
**Live frontend:** https://operational-genius.vercel.app/  
**Backend:** https://operational-genius.onrender.com/  
**API contract:** https://operational-genius.onrender.com/openapi.json  
**Swagger UI:** https://operational-genius.onrender.com/docs

### Changes completed in this release pass

- [x] PR #18 — recruiter demo guide and evidence checklist merged to main.
- [x] PR #19 — Analytics incident reads use the authenticated same-origin proxy; Knowledge Retrieval health uses a server-side authenticated proxy; merged to main.
- [x] Both PR previews reached Vercel READY before merge.
- [x] Latest PR #19 head commit passed the GitHub Actions `frontend-quality` job and Vercel preview status.
- [x] Corrected the backend URL trailing-slash normalization in the knowledge health proxy before final preview.
- [x] Retrieved and reviewed the deployed OpenAPI 3.1.0 definition: 30 paths, 39 operations, and 13 reusable schemas.
- [x] Recruiter guide documents the three-minute walkthrough, evidence checklist, privacy rules, and honest project limitations.

### Main and deployment state at snapshot time

- Main after merges: `bd59ae1f73bf3511341a098f33362351bae1e088`.
- Vercel production deployment for that main commit was **QUEUED** when checked. The prior production deployment remained READY on `085ca2dd2fd9b327b3000d15809bd7948b5bb13f`.
- A Vercel production deployment for the preceding documentation merge commit was BUILDING at the time of the check.
- Render deployment of the new merged commit had not yet been independently confirmed in this snapshot.
- Therefore, **the PRs are merged, but the final production rollout is not yet marked complete**. Recheck Vercel and Render after their deployment queues settle.

## Verification matrix

| Area | State | Evidence / limitation |
|---|---|---|
| Public frontend | Previously verified | Home page loaded and displayed simulated demo records |
| Reviewer login page | Page verified; successful login not verified | Login page loads; no credential was submitted during the audit |
| Anonymous protected-page routing | Verified | Analytics and Integrations redirected to reviewer login |
| Backend health | Verified before this merge | `GET /health` returned 200 |
| Shipment summary/list | Verified before this merge | Public read-only calls returned 200 and demo records |
| Integrations registry | Verified before this merge | Registry endpoint returned 200 |
| Agent status | Verified before this merge | Human approval required; automatic execution disabled |
| Knowledge status without token | Verified rejection | Returned 401 as expected |
| Authenticated Analytics after PR #19 | Preview build verified; authenticated UI not end-to-end verified | Preview is protected by Vercel Deployment Protection; no valid reviewer session was used |
| Knowledge health proxy after PR #19 | Build verified; authenticated live response not verified | Requires private reviewer session and correctly configured server-side token |
| Vercel final production rollout | Pending at snapshot time | Main deployment was QUEUED |
| Render final production rollout | Pending confirmation | New merged commit not yet independently confirmed |
| Reviewer secret parity | Not independently verified | Values were not read or compared; never infer from redacted secret output |
| Load, concurrency, penetration testing | Not completed | Not claimed as production certification |

## Earlier deployment warning — do not confuse with current state

An intermediate Vercel preview for commit `7892b382850f04ee21f9d189a6f5faf7922ef6ee` had state **ERROR**. It was superseded by the corrected preview for commit `494bb464fca92c6321dfe5d3158e61912db95f84`, which reached **READY** and passed the associated frontend-quality workflow. The older failed deployment is retained in history; it is not the latest PR #19 preview.

## Remaining actions before calling the release fully verified

- [ ] Confirm the Vercel production deployment for main commit `bd59ae1f73bf3511341a098f33362351bae1e088` reaches READY and the production alias points to it.
- [ ] Confirm Render deploys the same merged main commit and `/health` returns healthy.
- [ ] Run post-deploy read-only smoke checks for public API routes and the public frontend.
- [ ] With an authorized reviewer session, verify Analytics incidents and Integrations Knowledge Retrieval in the browser. Do not share credentials in chat.
- [ ] Privately confirm that the reviewer secret is configured consistently in Vercel and Render; do not expose its value.
- [ ] Capture genuine UI screenshots for the recruiter evidence checklist. Do not fabricate screenshots or claim unavailable authenticated screens are verified.

## Scope and safety boundary

Shipment and incident records remain simulated. Carrier/customer notifications and escalations remain simulation-only. There is no live carrier or ERP integration, no production SLA claim, and no completed penetration or load test. Do not enable live execution or use real customer data based on this portfolio release checklist alone.
