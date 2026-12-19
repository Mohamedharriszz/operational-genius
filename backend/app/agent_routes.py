from typing import Optional

from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .database import SessionLocal
from .models import Shipment
from .agent_engine import run_investigation
from .llm_engine import get_llm_status
from .live_context import build_live_shipment_context
from .approval_routes import verify_reviewer

router = APIRouter(prefix="/api/v1/agents", tags=["AI Agents"])


class InvestigationRequest(BaseModel):
    shipment_id: str
    concern: Optional[str] = ""


@router.get("/status")
def agent_status():
    return {
        "agent": "Shipment Investigation Agent",
        "framework": "LangGraph",
        "status": "available",
        "execution_mode": "human_approval_required",
        "automatic_execution": False,
        "ai_model": get_llm_status(),
        "gemini_enabled": (
            __import__("os").getenv("GEMINI_ENABLED", "false").lower()
            == "true"
        )
    }


@router.post("/investigate")
def investigate_shipment(
    request: InvestigationRequest,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token")
):
    verify_reviewer(reviewer_token)
    db: Session = SessionLocal()

    try:
        shipment = (
            db.query(Shipment)
            .filter(Shipment.external_id == request.shipment_id)
            .first()
        )

        if shipment is None:
            raise HTTPException(
                status_code=404,
                detail=f"Shipment {request.shipment_id} was not found."
            )

        shipment_data = {
            "id": shipment.id,
            "external_id": shipment.external_id,
            "status": shipment.status,
            "origin": shipment.origin,
            "destination": shipment.destination,
            "carrier": shipment.carrier,
            "promised_delivery": (
                str(shipment.promised_delivery)
                if shipment.promised_delivery else None
            ),
            "actual_delivery": (
                str(shipment.actual_delivery)
                if shipment.actual_delivery else None
            ),
            "live_context": build_live_shipment_context(
                shipment.origin, shipment.destination
            )
        }

        return run_investigation(
            shipment=shipment_data,
            concern=request.concern or ""
        )

    finally:
        db.close()
