import json
from uuid import uuid4
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Incident, Shipment, AuditEvent

router = APIRouter(prefix="/api/v1/incidents", tags=["Incidents"])


class IncidentCreate(BaseModel):
    title: str = Field(min_length=3, max_length=250)
    severity: Literal["low", "medium", "high"] = "medium"
    description: str = Field(default="", max_length=5000)
    shipment_id: str | None = Field(default=None, max_length=150)


def serialize_incident(row: Incident):
    return {
        "id": row.id,
        "incident_key": row.incident_key,
        "title": row.title,
        "description": row.description,
        "severity": row.severity,
        "status": row.status,
        "shipment_id": row.shipment_id,
        "source": row.source,
        "created_by": row.created_by,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None
    }


@router.get("")
def get_incidents(db: Session = Depends(get_db)):
    rows = db.query(Incident).order_by(Incident.created_at.desc()).limit(500).all()
    return {
        "environment": "DEMO_DATABASE",
        "data_source": "database",
        "total": len(rows),
        "items": [serialize_incident(row) for row in rows]
    }


@router.post("", status_code=201)
def create_incident(payload: IncidentCreate, db: Session = Depends(get_db)):
    if payload.shipment_id:
        shipment = db.query(Shipment).filter(
            Shipment.external_id == payload.shipment_id
        ).first()
        if shipment is None:
            raise HTTPException(status_code=404, detail="Linked shipment not found.")

    incident = Incident(
        incident_key=f"INC-{uuid4().hex[:10].upper()}",
        title=payload.title.strip(),
        description=payload.description.strip(),
        severity=payload.severity,
        status="new",
        shipment_id=payload.shipment_id,
        source="manual",
        created_by="operations_user"
    )
    db.add(incident)
    db.flush()

    db.add(AuditEvent(
        event_type="incident_created",
        entity_type="incident",
        entity_id=incident.incident_key,
        actor_id="operations_user",
        details=json.dumps({
            "shipment_id": incident.shipment_id,
            "severity": incident.severity,
            "source": incident.source
        })
    ))
    db.commit()
    db.refresh(incident)

    return {
        "message": "Incident created and stored in the database.",
        "data_source": "database",
        "incident": serialize_incident(incident)
    }
