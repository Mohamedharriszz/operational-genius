# Recruiter demo and evidence guide

## Purpose

Use this guide to present Operational Genius as an end-to-end Forward Deployed Engineering portfolio project. The goal is to show the problem, architecture, operational workflow, safety boundaries, engineering decisions, and validation evidence in a short, reproducible walkthrough.

- **Live demo:** https://operational-genius.vercel.app/
- **Reviewer sign-in:** https://operational-genius.vercel.app/login
- **Source:** https://github.com/Mohamedharriszz/operational-genius
- **Case study:** [Portfolio case study](PORTFOLIO_CASE_STUDY.md)
- **Workflow safeguards:** [Operations workflow validation](OPERATIONS_WORKFLOW_VALIDATION.md)

## Three-minute walkthrough

### 0:00–0:30 — Problem and product

Open the public overview. Explain:

> Logistics teams need to connect shipment visibility, delay investigation, policy evidence, carrier strategy, customer communication, and reviewer decisions. Operational Genius brings these steps into one workspace while keeping AI recommendations separate from operational authority.

Point out that the visible shipment and incident records are simulated demo data.

### 0:30–1:00 — Operational visibility

Open **Shipments** and show how shipment records are organized for investigation. Then open **Incidents** to explain how exceptions can be reviewed with context and an audit trail.

Do not imply that the sample records belong to a real customer or carrier.

### 1:00–1:45 — AI-assisted investigation

Open **AI Operations** (and Agent Studio if useful). Describe the five sequential specialist roles:

1. Shipment Risk — assesses delay and shipment risk.
2. Policy Research — retrieves relevant operating-policy evidence.
3. Carrier Strategy — prepares a recommended response.
4. Customer Communication — drafts a communication recommendation.
5. Supervisor — consolidates the result for human review.

Explain that the workflow is sequential and synchronous. It is not a continuously running autonomous agent. Document retrieval uses BM25 lexical search; do not describe it as semantic vector search.

### 1:45–2:30 — Human approval and auditability

If you have reviewer access, sign in privately and open **Approvals**. Show the request rationale and reviewer decision boundary. Then show the audit history or **Executions** page if suitable.

Key explanation:

> An approval records a human decision; it does not itself execute an action. Execution is a separate, allow-listed step. In this public demo, carrier notifications and escalations are simulation-only.

Do not approve or execute a record just to make the walkthrough look active. Do not show reviewer credentials, session tokens, private documents, or sensitive identifiers.

### 2:30–3:00 — Engineering and validation

Summarize the engineering work:

- Next.js / React frontend and FastAPI backend.
- SQLAlchemy persistence, with SQLite for local development and PostgreSQL when configured.
- Five-role LangGraph workflow and BM25 policy retrieval.
- Reviewer authentication, approval comments, audit attribution, and controlled simulation execution.
- Vercel frontend and Render backend.
- CI checks for backend tests, frontend lint, and production build.

State the boundary accurately: the Stage 28 backend CI run passed 67 tests. Production smoke checks confirmed public page reachability, backend health, database-backed simulated shipment summary, and unauthenticated rejection on protected approval endpoints. This is not a penetration test, production SLA, or load-test result.

## Evidence checklist

Capture these screenshots directly from the live application after checking the current screen contents:

| Evidence | What it should demonstrate | Privacy / accuracy check |
|---|---|---|
| Public overview | Product identity and shipment visibility | Keep simulated-data label visible |
| Shipments | Shipment list and operational fields | Use only demo records |
| AI Operations | Workflow roles and recommendation output | Avoid confidential document text |
| Incidents | Incident context and review surface | Hide personal or sensitive identifiers |
| Approvals | Human review boundary and pending/decided state | Never show credentials or session data |
| Audit / Executions | Traceability and separate execution record | Explain simulation-only behavior |
| GitHub Actions | Successful backend and frontend checks | Show run status, not secrets or environment values |

Only include screenshots that you personally captured from the deployed application. Do not create mock screenshots or present illustrative diagrams as production UI evidence. If a screen is empty or unavailable, omit it and describe the limitation rather than fabricating evidence.

## Recruiter-facing project summary

**Operational Genius is an AI-assisted logistics operations workspace built to demonstrate Forward Deployed Engineering skills.** It combines a full-stack application, a five-role LangGraph workflow, document-based policy retrieval, reviewer-controlled approvals, auditability, safe simulated execution, external data enrichment, observability, CI, and cloud deployment.

The project emphasizes deployment-aware engineering: translating an operational problem into a usable workflow, integrating multiple systems, defining safety boundaries, validating failure cases, and documenting what is and is not production-ready.

## Honest scope statement

- Shipment and incident records are simulated.
- Carrier/customer notifications and escalations are simulation-only.
- The project is not connected to a real carrier, ERP, or customer messaging provider.
- BM25 is lexical retrieval, not vector semantic retrieval.
- OSRM route estimates are not live traffic predictions.
- PostgreSQL concurrency/load testing, penetration testing, and formal production security review are not claimed as completed.
- The project is a portfolio demo, not a certified production logistics platform.

## Suggested portfolio links

Use the live demo and source links above, and link the [portfolio case study](PORTFOLIO_CASE_STUDY.md) for architecture and engineering decisions. Keep reviewer credentials private and share access only through an approved private channel if a reviewer needs to test authenticated features.
