
from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel, Field

from .database import SessionLocal
from .models import Shipment
from .multi_agent_engine import run_multi_agent_investigation
from .approval_routes import verify_reviewer

router = APIRouter(
    prefix="/api/v1/multi-agent",
    tags=["Multi-Agent Operations"]
)


class MultiAgentRequest(BaseModel):
    shipment_id: str = Field(min_length=1, max_length=100)
    concern: str = Field(default="", max_length=1000)


@router.get("/status")
def multi_agent_status():
    return {
        "status": "operational",
        "agents": [
            "Shipment Risk Agent",
            "Policy Research Agent",
            "Carrier Strategy Agent",
            "Customer Communication Agent",
            "Supervisor Agent"
        ],
        "workflow": "sequential_langgraph",
        "human_approval_required": True
    }


@router.post("/investigate")
def multi_agent_investigate(
    request: MultiAgentRequest,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
):
    verify_reviewer(reviewer_token)
    db = SessionLocal()

    try:
        shipment = db.query(Shipment).filter(
            Shipment.external_id == request.shipment_id
        ).first()

        if shipment is None:
            raise HTTPException(
                status_code=404,
                detail="Shipment not found"
            )

        shipment_data = {
            "external_id": shipment.external_id,
            "status": shipment.status,
            "origin": shipment.origin,
            "destination": shipment.destination,
            "carrier": shipment.carrier,
            "promised_delivery": (
                str(shipment.promised_delivery)
                if shipment.promised_delivery else None
            )
        }

        report = run_multi_agent_investigation(
            shipment=shipment_data,
            concern=request.concern
        )

        return report

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Multi-agent investigation failed: {str(exc)}"
        )
    finally:
        db.close()
