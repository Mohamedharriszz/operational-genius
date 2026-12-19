
import os
import json
import secrets

from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel, Field

from .database import SessionLocal, engine, Base
from .models import Shipment, ApprovalRequest, AuditEvent

Base.metadata.create_all(bind=engine)

router = APIRouter(
    prefix="/api/v1/approvals",
    tags=["Human Approval and Audit"]
)


class ApprovalCreate(BaseModel):
    shipment_id: str = Field(min_length=1, max_length=150)
    requested_action: str = Field(min_length=3, max_length=2000)
    rationale: str = Field(default="", max_length=3000)


class ApprovalDecision(BaseModel):
    decision: Literal["approved", "rejected"]
    comment: str = Field(min_length=1, max_length=2000)


def verify_reviewer(token: str | None):
    expected = os.getenv("DEMO_REVIEWER_TOKEN")

    if not expected:
        raise HTTPException(
            status_code=503,
            detail="Reviewer authentication is not configured."
        )

    if not token or not secrets.compare_digest(token, expected):
        raise HTTPException(
            status_code=401,
            detail="Invalid reviewer credentials."
        )

    return os.getenv("DEMO_REVIEWER_ID", "demo-reviewer-01")


def write_audit(
    db, event_type, entity_type, entity_id, actor_id, details
):
    event = AuditEvent(
        event_type=event_type,
        entity_type=entity_type,
        entity_id=str(entity_id),
        actor_id=actor_id,
        details=json.dumps(details)
    )
    db.add(event)


@router.post("/requests")
def create_approval_request(
    payload: ApprovalCreate,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token")
):
    reviewer_id = verify_reviewer(reviewer_token)
    db = SessionLocal()

    try:
        shipment = db.query(Shipment).filter(
            Shipment.external_id == payload.shipment_id
        ).first()

        if shipment is None:
            raise HTTPException(
                status_code=404,
                detail="Shipment not found"
            )

        approval = ApprovalRequest(
            shipment_id=payload.shipment_id,
            requested_action=payload.requested_action,
            rationale=payload.rationale,
            status="pending",
            requested_by=reviewer_id
        )

        db.add(approval)
        db.flush()

        write_audit(
            db, "approval_requested", "approval",
            approval.id, "operations_agent",
            {
                "shipment_id": payload.shipment_id,
                "requested_action": payload.requested_action
            }
        )

        db.commit()
        db.refresh(approval)

        return {
            "approval_id": approval.id,
            "shipment_id": approval.shipment_id,
            "status": approval.status,
            "message": "Approval request created. No action executed."
        }

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not create approval request."
        )
    finally:
        db.close()


@router.get("/requests")
def list_approval_requests(
    reviewer_token: str | None = Header(
        default=None, alias="X-Demo-Reviewer-Token"
    ),
    status: str = "pending"
):
    reviewer_id = verify_reviewer(reviewer_token)
    db = SessionLocal()

    try:
        query = db.query(ApprovalRequest)

        if status != "all":
            query = query.filter(ApprovalRequest.status == status)

        rows = query.order_by(
            ApprovalRequest.created_at.desc()
        ).limit(100).all()

        return {
            "reviewer": reviewer_id,
            "count": len(rows),
            "requests": [
                {
                    "approval_id": row.id,
                    "shipment_id": row.shipment_id,
                    "requested_action": row.requested_action,
                    "rationale": row.rationale,
                    "status": row.status,
                    "created_at": (
                        row.created_at.isoformat()
                        if row.created_at else None
                    )
                }
                for row in rows
            ]
        }
    finally:
        db.close()


@router.post("/requests/{approval_id}/decision")
def decide_approval(
    approval_id: int,
    payload: ApprovalDecision,
    reviewer_token: str | None = Header(
        default=None, alias="X-Demo-Reviewer-Token"
    )
):
    reviewer_id = verify_reviewer(reviewer_token)
    if not payload.comment.strip():
        raise HTTPException(status_code=422, detail="A reviewer comment is required.")
    db = SessionLocal()

    try:
        approval = db.query(ApprovalRequest).filter(
            ApprovalRequest.id == approval_id
        ).with_for_update().first()

        if approval is None:
            raise HTTPException(
                status_code=404,
                detail="Approval request not found"
            )

        if approval.status != "pending":
            raise HTTPException(
                status_code=409,
                detail="This approval request has already been decided."
            )

        approval.status = payload.decision
        approval.reviewer_id = reviewer_id
        approval.reviewer_comment = payload.comment
        approval.reviewed_at = datetime.now(timezone.utc)

        write_audit(
            db, "approval_decision", "approval",
            approval.id, reviewer_id,
            {
                "decision": payload.decision,
                "comment": payload.comment
            }
        )

        db.commit()

        return {
            "approval_id": approval.id,
            "status": approval.status,
            "reviewer_id": reviewer_id,
            "execution_performed": False,
            "message": (
                "Approval recorded. This endpoint does not execute actions."
            )
        }

    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not record approval decision."
        )
    finally:
        db.close()


@router.get("/audit")
def get_audit_events(
    reviewer_token: str | None = Header(
        default=None, alias="X-Demo-Reviewer-Token"
    ),
    limit: int = 50
):
    verify_reviewer(reviewer_token)
    db = SessionLocal()

    try:
        rows = db.query(AuditEvent).order_by(
            AuditEvent.created_at.desc()
        ).limit(max(1, min(limit, 200))).all()

        return {
            "count": len(rows),
            "events": [
                {
                    "id": row.id,
                    "event_type": row.event_type,
                    "entity_type": row.entity_type,
                    "entity_id": row.entity_id,
                    "actor_id": row.actor_id,
                    "details": row.details,
                    "created_at": (
                        row.created_at.isoformat()
                        if row.created_at else None
                    )
                }
                for row in rows
            ]
        }
    finally:
        db.close()
