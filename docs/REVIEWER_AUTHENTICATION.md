# Reviewer authentication

Operational Genius protects reviewer-only pages and API proxy routes with a server-verified session.

## Configuration

The frontend server must have DEMO_REVIEWER_TOKEN configured as a server-only environment variable. Set it in the Vercel project environment settings to the same value used by the Render backend.

- Do not prefix it with NEXT_PUBLIC_.
- Use Vercel's Sensitive environment-variable visibility for the credential.
- Do not put the value in source code, a committed .env file, screenshots, issues, or chat.
- Configure the environments in which reviewer access is required (Production and Preview as appropriate), then redeploy through the normal approved release process.
- The login form at /login accepts this credential. The server verifies it and issues an eight-hour signed session cookie.
- The cookie is HttpOnly, SameSite=Strict, Secure in production, and scoped to /. The reviewer token itself is never returned to the browser or stored in localStorage/sessionStorage.
- Protected frontend API routes independently verify the signed session. Mutating frontend routes also require a same-origin request.
- The backend independently verifies the reviewer token on reviewer-only reads and writes, including incident management, approval creation/decisions, shipment CSV ingestion, shipment detail, knowledge operations, agent investigations and execution. Never rely on the frontend navigation guard as the backend authorization boundary.
- Sign out clears the session cookie.

## Login abuse protection

The login route uses a shared PostgreSQL-backed limiter on the Render backend:

- Each login request atomically reserves one attempt in PostgreSQL before credential verification. Five attempts are allowed within the 15-minute window; a failed fifth attempt blocks subsequent requests for 15 minutes. A successful login clears the counter.
- The Vercel server derives a keyed HMAC of the edge-provided client IP before sending it to Render. The raw IP is not stored in the rate-limit table.
- Rate-limit records are pruned after 24 hours.
- Rate-limit operations require the server-to-server reviewer token and are not exposed as unauthenticated backend endpoints.
- If the frontend/backend reviewer tokens differ or the shared limiter cannot be reached, login fails closed with a configuration/service error rather than falling back to process-local counters.
- A blocked login returns HTTP 429 with a Retry-After header.

## Scope and limitations

This is a shared reviewer-credential gate for the demo environment, not individual user accounts, SSO, or a full identity provider. Anyone who knows the shared reviewer credential can sign in. The PostgreSQL limiter coordinates counters across Vercel serverless instances and restarts, but the database provider's backup/restore and failover guarantees still need independent verification.

For broader production use, replace the shared credential with an established identity provider, individual accounts, role-based access control, MFA and managed security monitoring. Rotate the shared credential in both backend and frontend environment settings if it is exposed, then redeploy both services through the approved release process.
