from pathlib import Path
import shutil

from fastapi import APIRouter, UploadFile, File, HTTPException, Header
from pydantic import BaseModel, Field

from .approval_routes import verify_reviewer

from .rag_engine import (
    UPLOAD_DIR,
    ingest_document,
    search_knowledge,
    knowledge_status
)

router = APIRouter(prefix="/api/v1/knowledge", tags=["Knowledge RAG"])

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".md"}
MAX_FILE_SIZE = 15 * 1024 * 1024


class KnowledgeQuery(BaseModel):
    query: str = Field(min_length=3, max_length=2000)
    top_k: int = Field(default=5, ge=1, le=10)


@router.get("/status")
def get_knowledge_status():
    return knowledge_status()


@router.post("/ingest")
async def upload_knowledge_document(
    file: UploadFile = File(...),
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
):
    verify_reviewer(reviewer_token)
    filename = Path(file.filename or "").name
    suffix = Path(filename).suffix.lower()

    if not filename or suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Upload a PDF, TXT or Markdown file."
        )

    destination = UPLOAD_DIR / filename

    try:
        content = await file.read()

        if not content:
            raise HTTPException(status_code=400, detail="Empty file.")

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File exceeds the 15 MB upload limit."
            )

        destination.write_bytes(content)

        try:
            result = ingest_document(destination)
        except Exception as exc:
            raise HTTPException(status_code=422, detail=str(exc))

        return {
            "message": "Document indexed successfully",
            "source_type": "user_uploaded_document",
            **result
        }

    finally:
        await file.close()


@router.post("/search")
def query_knowledge(
    request: KnowledgeQuery,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
):
    verify_reviewer(reviewer_token)
    try:
        results = search_knowledge(
            request.query,
            request.top_k
        )
        return {
            "query": request.query,
            "result_count": len(results),
            "evidence": results,
            "answer_mode": "retrieval_only"
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
from .database import SessionLocal
from .models import Shipment


@router.post("/investigate/{shipment_id}")
def investigate_with_knowledge(
    shipment_id: str,
    reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"),
):
    verify_reviewer(reviewer_token)
    db = SessionLocal()

    try:
        shipment = (
            db.query(Shipment)
            .filter(Shipment.external_id == shipment_id)
            .first()
        )

        if shipment is None:
            raise HTTPException(
                status_code=404,
                detail=f"Shipment {shipment_id} was not found."
            )

        query = (
            f"Shipment {shipment.external_id} has status "
            f"{shipment.status}. Origin {shipment.origin}, "
            f"destination {shipment.destination}, carrier "
            f"{shipment.carrier}. What operational policies and "
            f"procedures apply to this shipment?"
        )

        evidence = search_knowledge(query, top_k=5)

        if not evidence:
            return {
                "shipment_id": shipment.external_id,
                "risk_context": shipment.status,
                "investigation_status": "insufficient_knowledge",
                "message": "No indexed policy evidence was found.",
                "evidence": [],
                "execution_performed": False
            }

        return {
            "shipment_id": shipment.external_id,
            "shipment_status": shipment.status,
            "origin": shipment.origin,
            "destination": shipment.destination,
            "carrier": shipment.carrier,
            "investigation_status": "evidence_retrieved",
            "answer_mode": "retrieval_only",
            "evidence_count": len(evidence),
            "evidence": [
                {
                    "source": item["document"],
                    "page": item["page"],
                    "chunk_id": item["chunk_id"],
                    "similarity": item["similarity"],
                    "text": item["text"]
                }
                for item in evidence
            ],
            "approval_required_before_action": True,
            "execution_performed": False
        }

    finally:
        db.close()
