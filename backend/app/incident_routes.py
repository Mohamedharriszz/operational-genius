import json
import os
import secrets
from uuid import uuid4
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Incident, Shipment, AuditEvent, ApprovalRequest, ExecutionRecord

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
def get_incidents(
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
    db: Session = Depends(get_db)
):
    verify_incident_reviewer(reviewer_token)
    rows = db.query(Incident).order_by(Incident.created_at.desc()).limit(500).all()
    return {
        "environment": "DEMO_DATABASE",
        "data_source": "database",
        "total": len(rows),
        "items": [serialize_incident(row) for row in rows]
    }


@router.post("", status_code=201)
def create_incident(
    payload: IncidentCreate,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
    db: Session = Depends(get_db)
):
    reviewer_id = verify_incident_reviewer(reviewer_token)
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
        created_by=reviewer_id
    )
    db.add(incident)
    db.flush()

    db.add(AuditEvent(
        event_type="incident_created",
        entity_type="incident",
        entity_id=incident.incident_key,
        actor_id=reviewer_id,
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

    linked_shipment = None
    related_approvals = []
    related_executions = []
    risk_context = None

    if incident.shipment_id:
        shipment = db.query(Shipment).filter(
            Shipment.external_id == incident.shipment_id
        ).first()
        if shipment:
            status = str(shipment.status or "unknown").lower()
            risk_level = (
                "HIGH" if status in {"delayed", "exception", "failed", "lost", "damaged", "cancelled"}
                else "LOW" if status == "delivered"
                else "MEDIUM"
            )
            linked_shipment = {
                "external_id": shipment.external_id,
                "status": shipment.status,
                "origin": shipment.origin,
                "destination": shipment.destination,
                "carrier": shipment.carrier,
                "promised_delivery": shipment.promised_delivery,
                "actual_delivery": shipment.actual_delivery,
                "source": shipment.source
            }
            risk_context = {
                "level": risk_level,
                "basis": "Deterministic status-based screening; not a prediction.",
                "finding": f"Shipment status: {shipment.status}"
            }

            approval_rows = db.query(ApprovalRequest).filter(
                ApprovalRequest.shipment_id == shipment.external_id
            ).order_by(ApprovalRequest.created_at.desc()).all()
            approval_ids = [row.id for row in approval_rows]
            related_approvals = [{
                "approval_id": row.id,
                "status": row.status,
                "requested_action": row.requested_action,
                "rationale": row.rationale,
                "reviewer_id": row.reviewer_id,
                "reviewer_comment": row.reviewer_comment,
                "created_at": row.created_at.isoformat() if row.created_at else None
            } for row in approval_rows]

            if approval_ids:
                execution_rows = db.query(ExecutionRecord).filter(
                    ExecutionRecord.approval_id.in_(approval_ids)
                ).order_by(ExecutionRecord.id.desc()).all()
                related_executions = [{
                    "execution_id": row.id,
                    "approval_id": row.approval_id,
                    "action_type": row.action_type,
                    "status": row.status,
                    "attempt_count": row.attempt_count,
                    "mode": "simulation",
                    "result": row.result,
                    "created_at": row.created_at.isoformat() if row.created_at else None
                } for row in execution_rows]

    return {
        "incident": serialize_incident(incident),
        "history": history,
        "total_events": len(history),
        "linked_shipment": linked_shipment,
        "risk_context": risk_context,
        "related_approvals": related_approvals,
        "related_executions": related_executions,
        "reviewer": reviewer_id,
        "data_source": "database"
    }
