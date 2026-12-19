import os
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.openapi.utils import get_openapi
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Operational Genius API",
    description="Enterprise logistics operations intelligence API",
    version="0.1.0"
)

origins = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:3000"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["*"]
)

# Stage 1: clearly identified simulated company data.
DEMO_MODE = True


@app.get("/")
def root():
    return {
        "product": "Operational Genius",
        "message": "Enterprise Operations API is running",
        "version": "0.1.0",
        "demo_mode": DEMO_MODE,
        "docs": "/docs"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "operational-genius-api",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


@app.get("/api/v1/overview")
def overview():
    return {
        "company": "Demo Logistics Co.",
        "environment": "SIMULATED",
        "demo_mode": DEMO_MODE,
        "metrics": {
            "active_shipments": 1284,
            "on_time_delivery_pct": 94.8,
            "open_incidents": 23,
            "ai_resolutions": 187
        },
        "data_notice": (
            "All metrics are illustrative demo values, "
            "not measured live company results."
        )
    }


from app.database import Base, engine
from app import models

# Creates newly introduced tables without dropping existing records.
Base.metadata.create_all(bind=engine)

from app.auth_rate_limit_routes import router as auth_rate_limit_router
app.include_router(auth_rate_limit_router)

from app.shipment_routes import router as shipment_router
app.include_router(shipment_router)

from app.incident_routes import router as incident_router
app.include_router(incident_router)

from .integration_routes import router as integration_router
app.include_router(integration_router)

from .agent_routes import router as agent_router
app.include_router(agent_router)

from .knowledge_routes import router as knowledge_router
app.include_router(knowledge_router)

from .multi_agent_routes import router as multi_agent_router
app.include_router(multi_agent_router)

from .approval_routes import router as approval_router
app.include_router(approval_router)

from .execution_routes import router as execution_router
app.include_router(execution_router)

# Operational Genius observability
from .observability import (
    ObservabilityMiddleware,
    router as observability_router
)

app.add_middleware(ObservabilityMiddleware)
app.include_router(observability_router)


# Stage 13.8: publish the real reviewer-token contract in OpenAPI.
# Runtime verification remains in the route handlers; this only makes the
# existing requirement accurately discoverable by Swagger/OpenAPI clients.
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema

    schema = get_openapi(
        title=app.title,
        version=app.version,
        description=(
            app.description
            + "\n\nReviewer-only operations require the "
            + "`X-Demo-Reviewer-Token` header. Obtain this token "
            + "through the application's trusted server-side configuration; "
            + "never expose it in browser code or public clients. "
            + "Execution endpoints perform simulated actions only."
        ),
        routes=app.routes,
    )

    schema["servers"] = [
        {"url": "https://operational-genius.onrender.com", "description": "Deployed API"},
        {"url": "http://localhost:8000", "description": "Local development"},
    ]
    schema.setdefault("components", {}).setdefault("securitySchemes", {})[
        "ReviewerToken"
    ] = {
        "type": "apiKey",
        "in": "header",
        "name": "X-Demo-Reviewer-Token",
        "description": "Server-side demo reviewer credential. Do not share publicly.",
    }

    protected_responses = {
        "401": {"description": "Missing or invalid reviewer token."},
        "503": {"description": "Reviewer authentication is not configured."},
    }
    extra_responses = {
        "/api/v1/shipments/{shipment_id}/detail": {
            "404": {"description": "Shipment not found."},
        },
        "/api/v1/incidents/{incident_key}/status": {
            "404": {"description": "Incident not found."},
            "409": {"description": "Incident already has the requested status."},
        },
        "/api/v1/incidents/{incident_key}/history": {
            "404": {"description": "Incident not found."},
        },
        "/api/v1/approvals/requests/{approval_id}/decision": {
            "404": {"description": "Approval request not found."},
            "409": {"description": "Approval request has already been decided."},
            "500": {"description": "Could not record the approval decision."},
        },
        "/api/v1/execution/approvals/{approval_id}/execute": {
            "403": {"description": "Approval or requested action is not eligible for execution."},
            "404": {"description": "Approval request or shipment not found."},
            "409": {"description": "Execution is already running or conflicts with an earlier attempt."},
            "500": {"description": "Simulated execution failed."},
        },
    }

    for path, path_item in schema.get("paths", {}).items():
        for method, operation in path_item.items():
            if method not in {"get", "post", "put", "patch", "delete"}:
                continue

            parameters = operation.get("parameters", [])
            has_reviewer_header = any(
                parameter.get("in") == "header"
                and parameter.get("name", "").lower() == "x-demo-reviewer-token"
                for parameter in parameters
            )
            if has_reviewer_header:
                operation["parameters"] = [
                    parameter for parameter in parameters
                    if not (
                        parameter.get("in") == "header"
                        and parameter.get("name", "").lower() == "x-demo-reviewer-token"
                    )
                ]
                if not operation["parameters"]:
                    operation.pop("parameters", None)

                operation["security"] = [{"ReviewerToken": []}]
                operation.setdefault("responses", {}).update(protected_responses)
                operation["description"] = (
                    (operation.get("description") or "").strip()
                    + "\n\nRequires reviewer authentication."
                ).strip()

            for status_code, response in extra_responses.get(path, {}).items():
                operation.setdefault("responses", {}).setdefault(status_code, response)

            # The receiver accepts arbitrary JSON through Request.json(); make
            # that request contract visible without falsely restricting shape.
            if path == "/api/v1/integrations/webhooks/{provider}" and method == "post":
                operation["requestBody"] = {
                    "required": True,
                    "description": "Arbitrary JSON event payload supplied by the webhook sender.",
                    "content": {"application/json": {"schema": {}}},
                }

    app.openapi_schema = schema
    return app.openapi_schema


app.openapi = custom_openapi
