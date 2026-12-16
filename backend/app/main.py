import os
from datetime import datetime, timezone
from typing import Literal

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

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
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"]
)

# Stage 1: clearly identified simulated company data.
DEMO_MODE = True

INCIDENTS = [
    {
        "id": "INC-1042",
        "title": "Shipment delay — Chennai to Bengaluru",
        "severity": "high",
        "status": "investigating",
        "updated": "12 min ago",
        "source": "simulated"
    },
    {
        "id": "INC-1041",
        "title": "Warehouse inventory discrepancy",
        "severity": "medium",
        "status": "awaiting_approval",
        "updated": "28 min ago",
        "source": "simulated"
    },
    {
        "id": "INC-1040",
        "title": "Carrier delivery status missing",
        "severity": "low",
        "status": "resolved",
        "updated": "46 min ago",
        "source": "simulated"
    },
    {
        "id": "INC-1039",
        "title": "Route disruption — Mumbai region",
        "severity": "high",
        "status": "investigating",
        "updated": "1 hr ago",
        "source": "simulated"
    }
]


class IncidentCreate(BaseModel):
    title: str
    severity: Literal["low", "medium", "high"] = "medium"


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


@app.get("/api/v1/incidents")
def get_incidents():
    return {
        "environment": "SIMULATED",
        "total": len(INCIDENTS),
        "items": INCIDENTS
    }


@app.post("/api/v1/incidents", status_code=201)
def create_incident(payload: IncidentCreate):
    new_id = f"INC-{1043 + len(INCIDENTS) - 4}"

    incident = {
        "id": new_id,
        "title": payload.title,
        "severity": payload.severity,
        "status": "new",
        "updated": "just now",
        "source": "simulated"
    }

    INCIDENTS.insert(0, incident)

    return {
        "message": "Demo incident created",
        "environment": "SIMULATED",
        "incident": incident
    }


from app.database import Base, engine
from app import models
from app.shipment_routes import router as shipment_router

Base.metadata.create_all(bind=engine)
app.include_router(shipment_router)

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
