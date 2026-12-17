import json
import os
import secrets
from uuid import uuid4
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Header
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


class IncidentStatusUpdate(BaseModel):
    status: Literal["new", "open", "investigating", "resolved"]
    comment: str = Field(min_length=1, max_length=1000)


def verify_incident_reviewer(token: str | None):
    expected = os.getenv("DEMO_REVIEWER_TOKEN")
    if not expected:
        raise HTTPException(status_code=503, detail="Reviewer authentication is not configured.")
    if not token or not secrets.compare_digest(token, expected):
        raise HTTPException(status_code=401, detail="Invalid reviewer credentials.")
    return os.getenv("DEMO_REVIEWER_ID", "demo-reviewer-01")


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


@router.patch("/{incident_key}/status")
def update_incident_status(
    incident_key: str,
    payload: IncidentStatusUpdate,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
    db: Session = Depends(get_db)
):
    reviewer_id = verify_incident_reviewer(reviewer_token)
    comment = payload.comment.strip()
    if not comment:
        raise HTTPException(status_code=422, detail="A status-change comment is required.")

    incident = db.query(Incident).filter(
        Incident.incident_key == incident_key
    ).with_for_update().first()
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    if incident.status == payload.status:
        raise HTTPException(status_code=409, detail="Incident already has this status.")

    previous_status = incident.status
    incident.status = payload.status
    db.add(AuditEvent(
        event_type="incident_status_changed",
        entity_type="incident",
        entity_id=incident.incident_key,
        actor_id=reviewer_id,
        details=json.dumps({
            "previous_status": previous_status,
            "new_status": payload.status,
            "comment": comment
        })
    ))
    db.commit()
    db.refresh(incident)

    return {
        "message": "Incident status updated and audit event recorded.",
        "incident": serialize_incident(incident),
        "reviewer": reviewer_id,
        "execution_performed": False
    }

@router.get("/{incident_key}/history")
def get_incident_history(
    incident_key: str,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
    db: Session = Depends(get_db)
):
    reviewer_id = verify_incident_reviewer(reviewer_token)
    incident = db.query(Incident).filter(
        Incident.incident_key == incident_key
    ).first()
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found.")

    events = db.query(AuditEvent).filter(
        AuditEvent.entity_type == "incident",
        AuditEvent.entity_id == incident.incident_key
    ).order_by(AuditEvent.created_at.asc(), AuditEvent.id.asc()).all()

    history = []
    for event in events:
        try:
            details = json.loads(event.details) if event.details else {}
        except (TypeError, json.JSONDecodeError):
            details = {"raw": event.details}
        history.append({
            "id": event.id,
            "event_type": event.event_type,
            "actor_id": event.actor_id,
            "details": details,
            "created_at": event.created_at.isoformat() if event.created_at else None
        })

    return {
        "incident": serialize_incident(incident),
        "history": history,
        "total_events": len(history),
        "reviewer": reviewer_id,
        "data_source": "database"
    }
