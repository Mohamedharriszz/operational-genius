# Operational Genius

**AI-assisted logistics operations workspace with a human approval gate.**

- **Live demo:** https://operational-genius.vercel.app/
- **Source:** https://github.com/Mohamedharriszz/operational-genius
- **Portfolio case study:** [Engineering decisions, architecture, challenges, and limitations](docs/PORTFOLIO_CASE_STUDY.md)
- **Recruiter demo guide:** [Three-minute walkthrough and evidence checklist](docs/RECRUITER_DEMO_GUIDE.md)
- **OpenAPI reference:** [Complete endpoint inventory and request schemas](docs/OPENAPI_REFERENCE.md)
- **Release evidence:** [Release status and verification matrix](docs/RELEASE_STATUS_2026-12-19.md)

Operational Genius demonstrates shipment visibility, incident context, policy retrieval, coordinated specialist agents, human approvals, simulation-only execution, and operational observability.

> **Demo transparency:** shipment and incident records are simulated. Carrier notifications and escalations are simulation-only. The project is not connected to a real carrier or ERP and does not claim a production SLA.

## Capabilities

- Next.js workspace for overview, shipments, AI operations, Agent Studio, analytics, and approvals.
- Five sequential LangGraph roles: shipment risk, policy research, carrier strategy, customer communication, and supervisor.
- Reviewer-protected PDF, TXT, and Markdown ingestion with BM25 lexical retrieval.
- Approval requests, reviewer decisions, and audit records.
- Allow-listed, simulation-only execution after approval.
- Live Open-Meteo weather/geocoding and public OSRM route estimates (not live traffic).
- Database-backed API request metrics with 30-day retention; AI/provider counters are process-local and reset on restart.

## Architecture

```text
Next.js / React
      | REST API
      v
FastAPI service
  |-- SQLAlchemy: SQLite local / PostgreSQL configured
  |-- LangGraph: five-agent sequential workflow
  |-- BM25: document retrieval
  |-- Reviewer auth / approvals / audit / simulated execution
  |-- Observability
  +-- Open-Meteo / OSRM public APIs
```

See the [portfolio case study](docs/PORTFOLIO_CASE_STUDY.md), [Architecture](docs/ARCHITECTURE.md), [Security model](docs/SECURITY_MODEL.md), [operations workflow validation](docs/OPERATIONS_WORKFLOW_VALIDATION.md), and [API and data notes](docs/API_AND_DATA.md), and the [OpenAPI reference](docs/OPENAPI_REFERENCE.md).

## Run locally

### Backend (Python 3.13)

```bash
cd backend
python -m venv .venv
# Linux/macOS
source .venv/bin/activate
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
```

Generate a local reviewer token and set it as `DEMO_REVIEWER_TOKEN` in `backend/.env`:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Start the API:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

API docs: http://localhost:8000/docs  
Health: http://localhost:8000/health

### Frontend

```bash
cd frontend
npm ci
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8000` in `frontend/.env.local`, then:

```bash
npm run dev
```

Open http://localhost:3000.

## Quality checks

From the repository root:

```bash
python -m compileall -q backend/app backend/tests
PYTHONPATH=backend python -m unittest discover -s backend/tests -v
cd frontend
npm ci
npm run lint
npm run build
```

GitHub Actions runs backend tests and frontend lint/build workflows on relevant pull requests.

## Configuration

- `DATABASE_URL`: optional PostgreSQL URL; SQLite is used locally when absent.
- `FRONTEND_ORIGINS`: comma-separated allowed browser origins.
- `DEMO_REVIEWER_TOKEN`: reviewer credential for protected operations.
- `WEBHOOK_SECRET_CARRIER`: optional provider-specific token for the demo carrier webhook; absent configuration fails closed.
- `GEMINI_ENABLED=false`: default safe configuration.

Keep secrets in trusted server environment settings. Never commit `.env` files or place secrets in browser-exposed `NEXT_PUBLIC_*` variables.

## Deployment

- API: Render blueprint `render.yaml`, service root `backend`.
- Frontend: Vercel project root `frontend`; set `NEXT_PUBLIC_API_URL` to the API base URL.
- Set `FRONTEND_ORIGINS` to the exact deployed frontend origin.
- CI success, merge status, and production deployment are separate states.

After deployment, run `python scripts/smoke_test.py` against the API. See [Demo runbook](docs/DEMO_RUNBOOK.md), [Release checklist](docs/RELEASE_CHECKLIST.md), and [Pilot readiness](docs/PILOT_READINESS.md).

## Project status

The deployed portfolio demo includes shipment visibility, five sequential LangGraph roles, reviewer authentication, a human approval queue, audit history, allow-listed simulation-only execution, and request observability. Stage 28 adds regression coverage for approval, incident audit, and execution idempotency. The project uses simulated logistics records and is not a live carrier/ERP integration. See the operations workflow validation and portfolio case study for the tested boundaries and known limitations.

This is a portfolio demonstration. Confirm data rights, security controls, service contracts, backups, and operational support before adapting it for a real business.
