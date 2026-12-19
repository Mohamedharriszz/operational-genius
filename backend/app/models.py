from sqlalchemy import Column, Float, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.sql import func
from app.database import Base

class Shipment(Base):
    __tablename__ = "shipments"

    id = Column(Integer, primary_key=True, index=True)
    external_id = Column(String(150), unique=True, index=True, nullable=False)
    status = Column(String(80), default="unknown")
    origin = Column(String(200), default="Unknown")
    destination = Column(String(200), default="Unknown")
    carrier = Column(String(150), default="Unknown")
    promised_delivery = Column(String(80), nullable=True)
    actual_delivery = Column(String(80), nullable=True)
    source = Column(String(100), default="csv_upload")
    raw_record = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class ApprovalRequest(Base):
    __tablename__ = "approval_requests"

    id = Column(Integer, primary_key=True, index=True)
    shipment_id = Column(String(150), index=True, nullable=False)
    requested_action = Column(Text, nullable=False)
    rationale = Column(Text, nullable=True)
    status = Column(String(30), default="pending", nullable=False)
    requested_by = Column(String(100), default="operations_agent")
    reviewer_id = Column(String(100), nullable=True)
    reviewer_comment = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    reviewed_at = Column(DateTime(timezone=True), nullable=True)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String(100), nullable=False)
    entity_type = Column(String(100), nullable=False)
    entity_id = Column(String(150), nullable=False, index=True)
    actor_id = Column(String(100), nullable=False)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class ExecutionRecord(Base):
    __tablename__ = "execution_records"

    id = Column(Integer, primary_key=True, index=True)
    approval_id = Column(
        Integer,
        ForeignKey("approval_requests.id"),
        unique=True,
        nullable=False
    )
    idempotency_key = Column(String(200), unique=True, nullable=False)
    action_type = Column(String(100), nullable=False)
    status = Column(String(30), default="pending", nullable=False)
    attempt_count = Column(Integer, default=0, nullable=False)
    result = Column(Text, nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    incident_key = Column(String(40), unique=True, index=True, nullable=False)
    title = Column(String(250), nullable=False)
    description = Column(Text, nullable=True)
    severity = Column(String(20), nullable=False, default="medium")
    status = Column(String(30), nullable=False, default="new", index=True)
    shipment_id = Column(
        String(150),
        ForeignKey("shipments.external_id"),
        nullable=True,
        index=True
    )
    source = Column(String(40), nullable=False, default="manual")
    created_by = Column(String(100), nullable=False, default="operations_user")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )


class LoginAttempt(Base):
    __tablename__ = "reviewer_login_attempts"
    client_key = Column(String(64), primary_key=True)
    failure_count = Column(Integer, nullable=False, default=0)
    window_started_at = Column(Integer, nullable=False, index=True)
    blocked_until = Column(Integer, nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ApiRequestMetric(Base):
    __tablename__ = "api_request_metrics"

    id = Column(Integer, primary_key=True, index=True)
    method = Column(String(10), nullable=False)
    path = Column(String(250), nullable=False, index=True)
    status_code = Column(Integer, nullable=False, index=True)
    latency_ms = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
