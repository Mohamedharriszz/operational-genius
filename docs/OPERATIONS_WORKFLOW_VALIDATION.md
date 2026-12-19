# Operations workflow validation

## Scope

This validation gate protects the reviewer-controlled incident, approval, audit,
and simulated-execution boundaries. It runs in CI without production credentials
or changes to production records.

## Required invariants

- Reviewer-only incident and approval operations reject unauthenticated callers.
- Incident status changes require a non-empty reviewer comment and create an
  audit event identifying the reviewer and the previous/new status.
- Approval decisions require a non-empty reviewer comment.
- An approval decision changes the request state and records an audit event,
  but never starts an execution.
- A decided approval cannot be decided again.
- Execution is a separate endpoint and is eligible only for an approved request
  whose requested action matches the execution type.
- Execution remains simulation-only; it must not contact carriers, customers,
  or other external operational systems.

## CI coverage

`backend/tests/test_approval_decision_safety.py` exercises approval and
rejection decisions, reviewer attribution, audit payloads, duplicate-decision
conflicts, and the explicit no-execution response using isolated mocks.

The full backend suite is run by
`.github/workflows/backend-integration-tests.yml`:

```bash
cd backend
PYTHONPATH=. python -m unittest discover -s tests -v
```

## Production verification boundary

Read-only production checks may verify that the login page is reachable, the
unauthenticated session is false, protected APIs reject unauthenticated
requests, and the API health endpoint is healthy.

A credential owner must privately verify successful reviewer sign-in and the
authenticated incident/approval screens. Never put reviewer credentials in
chat, screenshots, test fixtures, or repository files. Do not approve or execute
a production record merely to demonstrate the workflow. Any live execution
verification must remain within the explicitly documented simulation boundary.