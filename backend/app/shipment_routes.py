import csv
import io
import json
import os
import secrets

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Header
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models import Shipment, ApprovalRequest, AuditEvent, ExecutionRecord

router = APIRouter(prefix="/api/v1/shipments", tags=["Shipments"])

def get_value(row, *names, default="Unknown"):
    normalized = {
        str(k).strip().lower().replace(" ", "_"): v
        for k, v in row.items()
        if k is not None
    }
    for name in names:
        value = normalized.get(name)
        if value is not None and str(value).strip():
            return str(value).strip()
    return default

@router.get("")
def list_shipments(limit: int = 100, db: Session = Depends(get_db)):
    limit = max(1, min(limit, 500))
    rows = db.query(Shipment).order_by(Shipment.id.desc()).limit(limit).all()
    return {
        "count": len(rows),
        "shipments": [
            {
                "id": x.id,
                "external_id": x.external_id,
                "status": x.status,
                "origin": x.origin,
                "destination": x.destination,
                "carrier": x.carrier,
                "promised_delivery": x.promised_delivery,
                "actual_delivery": x.actual_delivery,
                "source": x.source
            } for x in rows
        ]
    }

@router.get("/summary")
def shipment_summary(db: Session = Depends(get_db)):
    total = db.query(func.count(Shipment.id)).scalar() or 0
    statuses = db.query(
        Shipment.status, func.count(Shipment.id)
    ).group_by(Shipment.status).all()

    return {
        "total_shipments": total,
        "by_status": {status: count for status, count in statuses},
        "data_source": "database"
    }

def verify_shipment_reviewer(token):
    expected = os.getenv("DEMO_REVIEWER_TOKEN")
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="Reviewer authentication is not configured."
        )
    if not token or not secrets.compare_digest(token, expected):
        raise HTTPException(status_code=401, detail="Invalid reviewer credentials.")
    return os.getenv("DEMO_REVIEWER_ID", "demo-reviewer-01")


@router.get("/{shipment_id}/detail")
def shipment_detail(
    shipment_id: str,
    reviewer_token: str | None = Header(
        default=None, alias="X-Demo-Reviewer-Token"
    ),
    db: Session = Depends(get_db)
):
    reviewer_id = verify_shipment_reviewer(reviewer_token)
    shipment = db.query(Shipment).filter(
        Shipment.external_id == shipment_id
    ).first()

    if shipment is None:
        raise HTTPException(status_code=404, detail="Shipment not found.")

    approvals = db.query(ApprovalRequest).filter(
        ApprovalRequest.shipment_id == shipment_id
    ).order_by(ApprovalRequest.created_at.desc()).all()
    approval_ids = [row.id for row in approvals]

    executions = []
    if approval_ids:
        executions = db.query(ExecutionRecord).filter(
            ExecutionRecord.approval_id.in_(approval_ids)
        ).order_by(ExecutionRecord.id.desc()).all()

    audit_events = []
    if approval_ids:
        audit_events = db.query(AuditEvent).filter(
            AuditEvent.entity_id.in_([str(value) for value in approval_ids]),
            AuditEvent.entity_type.in_(["approval", "execution"])
        ).order_by(AuditEvent.created_at.desc()).limit(100).all()

    return {
        "reviewer": reviewer_id,
        "shipment": {
            "id": shipment.id,
            "external_id": shipment.external_id,
            "status": shipment.status,
            "origin": shipment.origin,
            "destination": shipment.destination,
            "carrier": shipment.carrier,
            "promised_delivery": shipment.promised_delivery,
            "actual_delivery": shipment.actual_delivery,
            "source": shipment.source,
            "created_at": shipment.created_at.isoformat() if shipment.created_at else None
        },
        "risk_context": {
            "level": (
                "HIGH" if str(shipment.status).lower() in {
                    "delayed", "exception", "failed", "lost", "damaged", "cancelled"
                } else "LOW" if str(shipment.status).lower() == "delivered"
                else "MEDIUM"
            ),
            "basis": "Deterministic status-based screening; not a prediction.",
            "findings": (
                [f"Shipment status indicates a problem: {shipment.status}"]
                if str(shipment.status).lower() in {
                    "delayed", "exception", "failed", "lost", "damaged", "cancelled"
                } else ["Shipment is marked as delivered."]
                if str(shipment.status).lower() == "delivered"
                else [f"Shipment requires monitoring. Current status: {shipment.status}"]
            )
        },
        "approvals": [
            {
                "approval_id": row.id,
                "status": row.status,
                "requested_action": row.requested_action,
                "rationale": row.rationale,
                "requested_by": row.requested_by,
                "reviewer_id": row.reviewer_id,
                "reviewer_comment": row.reviewer_comment,
                "created_at": row.created_at.isoformat() if row.created_at else None,
                "reviewed_at": row.reviewed_at.isoformat() if row.reviewed_at else None
            } for row in approvals
        ],
        "executions": [
            {
                "execution_id": row.id,
                "approval_id": row.approval_id,
                "action_type": row.action_type,
                "status": row.status,
                "attempt_count": row.attempt_count,
                "result": json.loads(row.result) if row.result else None,
                "error_message": row.error_message,
                "mode": "simulation",
                "created_at": row.created_at.isoformat() if row.created_at else None,
                "updated_at": row.updated_at.isoformat() if row.updated_at else None
            } for row in executions
        ],
        "audit_events": [
            {
                "id": row.id,
                "event_type": row.event_type,
                "entity_type": row.entity_type,
                "entity_id": row.entity_id,
                "actor_id": row.actor_id,
                "details": row.details,
                "created_at": row.created_at.isoformat() if row.created_at else None
            } for row in audit_events
        ],
        "execution_performed": any(row.status == "succeeded" for row in executions),
        "data_notice": "Shipment and workflow records are demo/imported database data. Risk level is a deterministic status-based screening."
    }


@router.post("/ingest")
async def ingest_csv(
    file: UploadFile = File(...),
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
    db: Session = Depends(get_db)
):
    verify_shipment_reviewer(reviewer_token)
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file.")

    try:
        content = await file.read()
        text = content.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))

        if not reader.fieldnames:
            raise ValueError("CSV has no header row.")

        inserted = 0
        skipped = 0

        for row_number, row in enumerate(reader, start=2):
            external_id = get_value(
                row, "shipment_id", "order_id", "id", default=""
            )

            if not external_id:
                skipped += 1
                continue

            existing = db.query(Shipment).filter_by(
                external_id=external_id
            ).first()

            if existing:
                skipped += 1
                continue

            shipment = Shipment(
                external_id=external_id,
                status=get_value(row, "status", "shipment_status"),
                origin=get_value(row, "origin", "source_city", "from"),
                destination=get_value(row, "destination", "destination_city", "to"),
                carrier=get_value(row, "carrier", "carrier_name"),
                promised_delivery=get_value(
                    row, "promised_delivery", "expected_delivery",
                    "delivery_date", default=""
                ),
                actual_delivery=get_value(
                    row, "actual_delivery", "delivered_at", default=""
                ),
                source="csv_upload",
                raw_record=json.dumps(row, default=str)
            )
            db.add(shipment)
            inserted += 1

        db.commit()

        return {
            "message": "CSV ingestion completed",
            "inserted": inserted,
            "skipped": skipped,
            "filename": file.filename
        }

    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc))
