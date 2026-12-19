# Operations workflow validation

## Scope

This CI gate protects reviewer-controlled incident, approval, audit, and simulated-execution boundaries. Tests use isolated mocks and do not use production credentials or modify production records.

## Required invariants

- Reviewer-only incident and approval operations reject unauthenticated callers.
- Incident status changes require a non-empty comment and record reviewer attribution plus previous/new status in the audit trail.
- Approval decisions require a non-empty reviewer comment and are persisted with reviewer attribution.
- An approval decision never starts execution.
- A decided approval cannot be decided again.
- Execution requires an approved request and an action compatible with the approved intent.
- Execution requests are serialized by locking the approval and execution rows; duplicate successful execution is idempotently returned, and an in-progress execution is rejected.
- Execution remains allow-listed and simulation-only; no carrier or customer is contacted.

## Automated coverage

`backend/tests/test_approval_decision_safety.py` covers approval/rejection decisions, audit payloads, reviewer attribution, duplicate decisions, and missing approvals.

`backend/tests/test_execution_safety.py` covers unapproved requests, mismatched actions, intent matching, already-succeeded idempotency, and in-progress duplicate prevention.

`backend/tests/test_incident_audit_safety.py` covers incident status audit creation, required comments, and duplicate status rejection.

Run the complete backend suite from the repository root:

```bash
python -m compileall -q backend/app backend/tests scripts
PYTHONPATH=backend python -m unittest discover -s backend/tests -v
```

## Production verification boundary

Read-only production checks may verify reachability, public health, unauthenticated session state, and protected API rejection. The credential owner privately verifies successful sign-in and authenticated screens. Never put reviewer credentials in chat, screenshots, test fixtures, or repository files. Do not approve or execute a production record just to demonstrate the workflow.

## Known limitations

These tests do not replace real PostgreSQL concurrency/load testing, penetration testing, backup/restore validation, or a full browser-based authenticated workflow test. The production demo data is simulated, and execution adapters do not send real-world messages.