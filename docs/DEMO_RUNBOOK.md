# Demo runbook

## Before the demo

1. Start the backend and frontend using the README instructions.
2. Confirm `GET /health` returns `status: healthy`.
3. Confirm the frontend points to the correct API base URL.
4. Retrieve the reviewer token from trusted server configuration; do not paste it into source code, screenshots, or public notes.
5. Keep the demo label visible and explain that shipment records and execution are simulated.

## Suggested walkthrough

1. **Overview:** show shipment summary and incident list; explain which values are demo data.
2. **Shipments:** open a shipment and explain its status, origin, destination, and carrier fields.
3. **Agent Studio:** enter the reviewer token in the reviewer field, refresh, select a shipment, and run an investigation.
4. **Policy retrieval:** upload a non-confidential sample PDF/TXT/Markdown document and search for a relevant policy phrase.
5. **Investigation report:** review risk classification, retrieved policy evidence, carrier recommendation, and unsent customer draft.
6. **Approvals:** show that recommendations and execution are separate; approval is required before demo execution.
7. **Observability:** show API request metrics and clarify which metrics persist versus reset with the process.

## Authenticated demo webhook

Configure `WEBHOOK_SECRET_CARRIER` on the backend before attempting a carrier webhook demo. Do not share the value.

Example request (replace the placeholder locally; never commit a real token):

```bash
curl -X POST "$API_BASE_URL/api/v1/integrations/webhooks/carrier" \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Token: $WEBHOOK_SECRET_CARRIER" \
  -d '{"event":"shipment.updated","shipment_id":"DEMO-SHIPMENT-01"}'
```

The event-list endpoint requires the reviewer token. The webhook receiver stores demonstration events only; it does not update shipments or contact carriers.

## Stop conditions

- If reviewer authentication is not configured, protected features should return 503. Do not bypass the check.
- If an external provider is rate-limited or unavailable, explain the fallback rather than claiming live data was returned.
- Never upload confidential customer data, credentials, or personal records to the demo.
- Never describe a draft customer message as sent.
- Never describe simulated execution as a real carrier action.
