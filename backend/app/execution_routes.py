import os
import json
import secrets

from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError

from .database import SessionLocal, engine, Base
from .models import Shipment, ApprovalRequest, AuditEvent, ExecutionRecord
from .execution_engine import execute_demo_action

Base.metadata.create_all(bind=engine)

router = APIRouter(
    prefix="/api/v1/execution",
    tags=["Controlled Execution"]
)


class ExecuteRequest(BaseModel):
    action_type: Literal["notify_carrier", "escalate_operations"]


def verify_reviewer(token):
    expected = os.getenv("DEMO_REVIEWER_TOKEN")

    if not expected:
        raise HTTPException(503, "Reviewer authentication is not configured.")

    if not token or not secrets.compare_digest(token, expected):
        raise HTTPException(401, "Invalid reviewer credentials.")

    return os.getenv("DEMO_REVIEWER_ID", "demo-reviewer-01")


def action_matches_approval(action_type, requested_action):
    text = (requested_action or "").lower()

    if action_type == "notify_carrier":
        return "carrier" in text and any(
            word in text for word in ["contact", "notify", "notification", "inform"]
        )

    if action_type == "escalate_operations":
        return any(word in text for word in [
            "operations", "operation", "manager", "escalat"
        ])

    return False


def add_audit(db, event_type, approval_id, reviewer_id, details):
    db.add(AuditEvent(
        event_type=event_type,
        entity_type="execution",
        entity_id=str(approval_id),
        actor_id=reviewer_id,
        details=json.dumps(details)
    ))


@router.post("/approvals/{approval_id}/execute")
def execute_approved_action(
    approval_id: int,
    payload: ExecuteRequest,
    reviewer_token: str | None = Header(
        default=None, alias="X-Demo-Reviewer-Token"
    )
):
    reviewer_id = verify_reviewer(reviewer_token)
    db = SessionLocal()

    try:
        approval = db.query(ApprovalRequest).filter(
            ApprovalRequest.id == approval_id
        ).with_for_update().first()

        if approval is None:
            raise HTTPException(404, "Approval request not found.")

        if approval.status != "approved":
            raise HTTPException(
                403,
                "Only approved requests can be executed."
            )

        if not action_matches_approval(
            payload.action_type, approval.requested_action
        ):
            raise HTTPException(
                403,
                "Requested action does not match the approved action."
            )

        shipment = db.query(Shipment).filter(
            Shipment.external_id == approval.shipment_id
        ).first()

        if shipment is None:
            raise HTTPException(404, "Shipment not found.")

        # Preserve the value before the database session closes.
        shipment_id = approval.shipment_id

        record = db.query(ExecutionRecord).filter(
            ExecutionRecord.approval_id == approval_id
        ).with_for_update().first()

        if record and record.status == "succeeded":
            return {
                "execution_id": record.id,
                "status": "succeeded",
                "already_executed": True,
                "execution_performed": False,
                "message": "This approved action was already executed."
            }

        if record and record.status == "running":
            raise HTTPException(409, "Execution is already in progress.")

        if record is None:
            record = ExecutionRecord(
                approval_id=approval_id,
                idempotency_key=f"approval-{approval_id}",
                action_type=payload.action_type,
                status="running",
                attempt_count=1
            )
            db.add(record)
        else:
            if record.action_type != payload.action_type:
                raise HTTPException(
                    409,
                    "Retry action must match the original action."
                )
            record.status = "running"
            record.attempt_count += 1
            record.error_message = None

        add_audit(
            db, "execution_started", approval_id, reviewer_id,
            {"action_type": payload.action_type,
             "attempt": record.attempt_count}
        )

        db.commit()
        db.refresh(record)

        execution_id = record.id

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Duplicate execution request.")
    except Exception:
        db.rollback()
        raise HTTPException(500, "Could not start execution.")
    finally:
        db.close()

    # Execute only after the approved execution record is committed.
    try:
        result = execute_demo_action(
            payload.action_type,
            shipment_id
        )

        db = SessionLocal()
        try:
            record = db.query(ExecutionRecord).filter(
                ExecutionRecord.id == execution_id
            ).first()

            record.status = "succeeded"
            record.result = json.dumps(result)
            record.error_message = None

            add_audit(
                db, "execution_succeeded", approval_id, reviewer_id,
                {"execution_id": execution_id, "result": result}
            )
            db.commit()

            return {
                "execution_id": execution_id,
                "approval_id": approval_id,
                "status": "succeeded",
                "attempt_count": record.attempt_count,
                "result": result,
                "execution_performed": True,
                "mode": "simulation"
            }
        finally:
            db.close()

    except Exception as exc:
        db = SessionLocal()
        try:
            record = db.query(ExecutionRecord).filter(
                ExecutionRecord.id == execution_id
            ).first()

            if record:
                record.status = "failed"
                record.error_message = str(exc)[:1000]

                add_audit(
                    db, "execution_failed", approval_id, reviewer_id,
                    {"execution_id": execution_id,
                     "error": str(exc)[:500]}
                )
                db.commit()
        finally:
            db.close()

        raise HTTPException(500, "Execution failed. A retry may be attempted.")


@router.get("/status")
def execution_status(
    reviewer_token: str | None = Header(
        default=None, alias="X-Demo-Reviewer-Token"
    )
):
    verify_reviewer(reviewer_token)
    db = SessionLocal()

    try:
        rows = db.query(ExecutionRecord).order_by(
            ExecutionRecord.id.desc()
        ).limit(100).all()

        return {
            "count": len(rows),
            "executions": [
                {
                    "execution_id": row.id,
                    "approval_id": row.approval_id,
                    "shipment_id": (
                        db.query(ApprovalRequest.shipment_id)
                        .filter(ApprovalRequest.id == row.approval_id)
                        .scalar()
                    ),
                    "action_type": row.action_type,
                    "status": row.status,
                    "attempt_count": row.attempt_count,
                    "result": json.loads(row.result) if row.result else None,
                    "mode": "simulation",
                    "error_message": row.error_message
                }
                for row in rows
            ]
        }
    finally:
        db.close()
