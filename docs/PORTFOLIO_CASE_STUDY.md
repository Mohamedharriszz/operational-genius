# Operational Genius — portfolio case study

## One-line summary

An AI-assisted logistics operations workspace that connects shipment visibility, incident investigation, policy retrieval, reviewer decisions, audit history, and controlled simulation-only execution.

## Problem

Logistics operations teams often work across disconnected shipment data, delay signals, policy documents, carrier follow-ups, and manual approvals. This project explores how an AI-assisted workflow can bring those steps into one traceable workspace without giving an agent unchecked authority to perform operational actions.

## What I built

- A responsive Next.js and React operations workspace with overview, shipments, incidents, AI operations, Agent Studio, approvals, executions, integrations, and analytics surfaces.
- A FastAPI backend with typed REST endpoints and SQLAlchemy persistence using SQLite locally and PostgreSQL when configured.
- A five-role sequential LangGraph workflow: shipment risk, policy research, carrier strategy, customer communication draft, and supervisor review.
- A reviewer-protected knowledge workflow for PDF, TXT, and Markdown documents, with extraction, chunking, metadata, and BM25 lexical retrieval.
- Human approval requests and decisions with mandatory comments, reviewer attribution, and audit events.
- A separate allow-listed execution endpoint. Demo actions are simulation-only and do not send real carrier or customer messages.
- Open-Meteo weather/geocoding and public OSRM route estimates as external data enrichments. OSRM estimates are not live traffic predictions.
- Request-level observability with persisted route, status, and latency metrics.

## Architecture

```text
Next.js / React workspace
        | same-origin API routes + REST
        v
FastAPI backend
  |-- SQLAlchemy persistence (SQLite / PostgreSQL)
  |-- LangGraph five-role workflow
  |-- PDF/TXT/Markdown extraction + BM25 retrieval
  |-- Reviewer authentication + durable login throttling
  |-- Incidents + approvals + audit history
  |-- Allow-listed simulation execution
  +-- Open-Meteo / OSRM adapters
```

## Engineering challenges and solutions

### 1. AI recommendations versus operational authority

An AI recommendation should not automatically trigger a carrier or customer action. I separated investigation, approval, and execution. Reviewers must authenticate and provide a comment; approval only records a decision. Execution is a separate endpoint and remains simulation-only.

### 2. Duplicate and concurrent actions

Repeated clicks or concurrent requests can create duplicate work. Approval decisions use row-level locking and reject already-decided requests. Execution records use a unique approval relationship and idempotency key; Stage 28 adds row locks around the approval and execution record, plus regression tests for already-succeeded and in-progress requests.

### 3. Secure reviewer access

Reviewer credentials stay in server environment configuration. The application uses constant-time token comparison at the backend boundary and a signed, HttpOnly browser session at the frontend. Same-origin checks protect sensitive browser routes, and login attempts are rate-limited using PostgreSQL-backed state. No credentials belong in the repository, screenshots, or public portfolio post.

### 4. Traceability

Incident status changes and approval decisions record actor identity, comments, and transition details in audit events. The workflow is designed so a reviewer can understand who changed what and why.

### 5. Realistic data without misleading claims

The public demo uses clearly labelled simulated shipment and incident records. Weather/geocoding and route estimates use public providers, but the project is not connected to a real carrier, ERP, or customer messaging provider.

### 6. Deployment and reliability

The frontend is deployed on Vercel and the FastAPI backend on Render. CI runs backend compile/tests and frontend lint/build workflows. Release status, CI status, and live production verification are treated as separate checks.

## Security and privacy

- No reviewer password or token is required for the public project README or LinkedIn post.
- Secrets are expected only in hosting-provider environment settings; never commit `.env` files.
- Browser-visible configuration must not contain server credentials.
- Reviewer-only routes reject unauthenticated requests.
- Login throttling is persisted in PostgreSQL and fails closed if the shared limiter is unavailable.
- Carrier notification and escalation adapters are simulation-only.
- Do not upload confidential customer or shipment documents to the public demo.

## Validation evidence

- Backend CI has passed the initial Stage 28 approval-safety test suite.
- Stage 28 adds tests for approval decisions, incident audit transitions, execution idempotency, and in-progress duplicate prevention.
- Production checks previously confirmed the frontend login page is reachable, unauthenticated session state is false, protected approvals return HTTP 401 without a reviewer session, and the Render health endpoint is healthy.
- The project owner has confirmed that reviewer login and the authenticated Approvals page work in the deployed application.

## Known limitations

- Shipment and incident records are simulated demo data, not live business records.
- Execution is simulation-only; no real carrier/customer action is sent.
- BM25 is lexical retrieval, not vector semantic search.
- Public OSRM routing is an estimate and does not provide live traffic or a production SLA.
- The five-agent workflow is sequential and synchronous, not a continuously running autonomous agent.
- This portfolio project is not a production security certification. A real rollout would require threat modelling, tenant isolation, provider contracts, backup/restore drills, load testing, monitoring/incident response, and formal security review.

## Live demo and source

- Live workspace: https://operational-genius.vercel.app/
- Reviewer login: https://operational-genius.vercel.app/login
- Source code: https://github.com/Mohamedharriszz/operational-genius
- Architecture: `docs/ARCHITECTURE.md`
- Security model: `docs/SECURITY_MODEL.md`
- Operations validation: `docs/OPERATIONS_WORKFLOW_VALIDATION.md`

## Suggested reviewer walkthrough

1. Open the public overview and inspect simulated shipment visibility.
2. Sign in privately using the reviewer account; never share credentials.
3. Open Incidents and inspect an incident's linked shipment context and history.
4. Open Approvals and review a pending request with its rationale.
5. Observe that an approval decision does not itself execute an action.
6. Open Executions to inspect the separately recorded simulation history.

Do not approve or execute a live record solely for a public demo.