# OPERATIONAL GENIUS

Autonomous Enterprise Operations Platform.

## Project objective

Build an AI-powered logistics operations platform that can:
- Ingest shipment and operational events.
- Investigate operational exceptions.
- Analyze weather and route context.
- Coordinate specialized AI agents.
- Recommend business actions.
- Request human approval.
- Execute authorized integrations.
- Verify outcomes and maintain audit records.

## Technology

### Frontend
- Next.js
- React
- TypeScript
- Responsive CSS
- Vercel deployment target

### Backend
- Python
- FastAPI
- Pydantic
- REST API

### Planned capabilities
- PostgreSQL
- LangGraph
- Retrieval-augmented generation
- MCP tool integration
- Redis background processing
- Observability and evaluation
- Docker and CI/CD

## Stage 1

The first stage provides:
- Website dashboard foundation.
- FastAPI backend.
- API health endpoint.
- Demo operations metrics.
- Demo incident endpoints.
- Initial project documentation.

## Data transparency

All initial company metrics and incident records are simulated.
They are not real customer records or live shipment tracking results.

Future stages will introduce public datasets, external APIs
and real integrations with appropriate access permissions.

## Run the backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

API documentation:
`/docs`

Health check:
`/health`

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open:
`http://localhost:3000`

## Deployment plan

- Frontend: Vercel
- Python API: separate Python-compatible hosting
- Database: PostgreSQL hosting
- Background processing: worker service

## Project status

Stage 1: Foundation implementation.


## Execution and Demo Safety

Operational Genius currently uses simulated business execution.
Approval workflows, execution records, carrier notifications, and
recovery demonstrations do not perform real-world carrier actions
or modify external business systems.

Human approval is required before the demo execution workflow.
The demo execution engine records simulated outcomes only.

## Data and Integration Transparency

- Shipment and incident records are demo/simulated business data.
- Open-Meteo weather and geocoding are public live API integrations.
- OSRM provides public route estimates, not live traffic data.
- Gemini integration is optional and disabled by default.
- Monitoring metrics are currently in-process and reset on restart.

This project is a portfolio demonstration, not a production service
with a guaranteed uptime or service-level agreement.


## Execution and Demo Safety

Operational Genius is demonstrated using simulated business records
for Demo Logistics Co. Any execution shown in this demonstration is
simulated and does not trigger real-world carrier actions.

**No real-world carrier actions** are performed by this demo.

Live external data integrations, where configured, are identified
separately from simulated business records and execution.


## Authenticated demo webhooks

The demo webhook receiver requires a provider-specific shared token. Configure `WEBHOOK_SECRET_CARRIER` in the backend environment (Render or local `.env`) and send it in the `X-Webhook-Token` header when posting JSON to `/api/v1/integrations/webhooks/carrier`. Requests must use `Content-Type: application/json` and are limited to 1 MB. Missing configuration fails closed with HTTP 503; invalid tokens return HTTP 401. Listing stored webhook events at `/api/v1/integrations/webhooks/events` requires the normal `X-Demo-Reviewer-Token` reviewer credential. Do not commit either secret. The receiver remains a demonstration integration, not a production carrier integration.
