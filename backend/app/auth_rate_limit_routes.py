import time
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .approval_routes import verify_reviewer
from .database import get_db
from .models import LoginAttempt

router = APIRouter(prefix="/api/v1/auth/rate-limit", tags=["Reviewer Authentication"])
WINDOW_SECONDS = 900
BLOCK_SECONDS = 900
MAX_FAILURES = 5
RETENTION_SECONDS = 86400

class LoginRateLimitKey(BaseModel):
    client_key: str = Field(pattern=r"^[a-f0-9]{64}$")

def _prune(db: Session, now: int):
    db.query(LoginAttempt).filter(LoginAttempt.window_started_at < now - RETENTION_SECONDS).delete(synchronize_session=False)

def _reset_if_expired(row: LoginAttempt, now: int):
    expired_block = row.blocked_until is not None and row.blocked_until <= now
    expired_window = now - row.window_started_at >= WINDOW_SECONDS
    if expired_block or (expired_window and not (row.blocked_until and row.blocked_until > now)):
        row.failure_count = 0
        row.window_started_at = now
        row.blocked_until = None

def _get_or_create(db: Session, client_key: str, now: int):
    row = db.query(LoginAttempt).filter(LoginAttempt.client_key == client_key).with_for_update().first()
    if row is not None:
        return row
    row = LoginAttempt(client_key=client_key, failure_count=0, window_started_at=now, blocked_until=None)
    db.add(row)
    try:
        db.flush()
        return row
    except IntegrityError:
        db.rollback()
        row = db.query(LoginAttempt).filter(LoginAttempt.client_key == client_key).with_for_update().first()
        if row is None:
            raise HTTPException(status_code=503, detail="Login protection storage is temporarily unavailable.")
        return row

@router.post("/attempt")
def reserve_login_attempt(payload: LoginRateLimitKey, reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"), db: Session = Depends(get_db)):
    # Atomically reserve each login attempt before credential verification. This
    # prevents concurrent requests from all passing a separate pre-check.
    verify_reviewer(reviewer_token)
    now = int(time.time())
    _prune(db, now)
    row = _get_or_create(db, payload.client_key, now)
    _reset_if_expired(row, now)
    if row.blocked_until and row.blocked_until > now:
        retry_after = max(1, row.blocked_until - now)
        db.commit()
        return {"limited": True, "retry_after_seconds": retry_after}
    row.failure_count += 1
    if row.failure_count >= MAX_FAILURES:
        # The fifth request is allowed to complete; a successful sign-in clears
        # the counter. A failed fifth request blocks every subsequent attempt.
        row.blocked_until = now + BLOCK_SECONDS
    db.commit()
    return {"limited": False, "retry_after_seconds": 0}

@router.post("/clear")
def clear_login_failures(payload: LoginRateLimitKey, reviewer_token: str | None = Header(default=None, alias="X-Demo-Reviewer-Token"), db: Session = Depends(get_db)):
    verify_reviewer(reviewer_token)
    db.query(LoginAttempt).filter(LoginAttempt.client_key == payload.client_key).delete(synchronize_session=False)
    db.commit()
    return {"cleared": True}
