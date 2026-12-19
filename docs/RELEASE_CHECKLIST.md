# Release checklist

## Source and quality

- [ ] Confirm the intended release commit and branch.
- [ ] Confirm Stage 15, Stage 16, and Stage 17 PR dependencies are merged in order.
- [ ] Backend compile and unit tests pass.
- [ ] Frontend ESLint and production build pass.
- [ ] No secrets, local databases, upload files, or runtime logs are tracked.
- [ ] Review dependency/security alerts and known limitations.

## Configuration

- [ ] Set `NEXT_PUBLIC_API_URL` to the intended API URL.
- [ ] Set `FRONTEND_ORIGINS` to exact allowed frontend origins.
- [ ] Set a strong `DEMO_REVIEWER_TOKEN` on the API host.
- [ ] Set `WEBHOOK_SECRET_CARRIER` only if the demo webhook is needed.
- [ ] Verify `GEMINI_ENABLED=false` unless separately approved and tested.
- [ ] Verify database connection, storage durability, and backup policy.

## Deployment and smoke tests

- [ ] Confirm the backend deployment is successful.
- [ ] Confirm the frontend deployment is successful.
- [ ] Run `python scripts/smoke_test.py` against the deployed API.
- [ ] Test reviewer-protected endpoints with and without a valid reviewer token.
- [ ] Test Agent Studio and knowledge retrieval with a non-confidential sample.
- [ ] Confirm no external carrier/customer action is sent.
- [ ] Review logs and observability metrics.

## Rollback

- [ ] Record the previous known-good backend and frontend deployment IDs.
- [ ] Document the rollback operator and decision owner.
- [ ] Verify database migration compatibility before rollback.
- [ ] Keep a copy of the release notes and smoke-test output.
