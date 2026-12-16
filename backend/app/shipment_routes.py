import csv
import io
import json

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models import Shipment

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

@router.post("/ingest")
async def ingest_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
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
