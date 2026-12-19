# Reviewer authentication

Operational Genius protects reviewer-only pages and API proxy routes with a server-verified session.

## Configuration

The frontend server must have `DEMO_REVIEWER_TOKEN` configured as a server-only environment variable. Set it in the Vercel project environment settings to the **same value** used by the Render backend.

- Do not prefix it with `NEXT_PUBLIC_`.
- Do not put the value in source code, a committed `.env` file, screenshots, issues, or chat.
- Configure the environments in which reviewer access is required (Production and Preview as appropriate), then redeploy through the normal approved release process.
- The login form at `/login` accepts this credential. The server verifies it and issues an eight-hour signed session cookie.
- The cookie is HttpOnly, SameSite=Strict, Secure in production, and scoped to `/`. The reviewer token itself is never returned to the browser or stored in localStorage/sessionStorage.
- Protected frontend API routes independently verify the signed session. Mutating frontend routes also require a same-origin request.
- The backend independently verifies the reviewer token on reviewer-only reads and writes, including incident management, approval creation/decisions, shipment CSV ingestion, shipment detail, knowledge operations, agent investigations and execution. Never rely on the frontend navigation guard as the backend authorization boundary.
- Sign out clears the session cookie.
- Login rejects a client identifier after five failed attempts within 15 minutes and returns HTTP 429 with a Retry-After header for a 15-minute cooldown.

If the frontend variable is missing, login returns a configuration error rather than silently falling back to an unauthenticated proxy.

## Scope and limitations

This is a shared reviewer-credential gate for the demo environment, not individual user accounts, SSO, or a full identity provider. Anyone who knows the shared reviewer credential can sign in.

The login limiter is a bounded in-memory, per-instance defense-in-depth control. It reduces repeated guessing against a warm instance but is **not durable or globally coordinated**: serverless instance restarts and multiple instances can reset or split counters. Before public production use, replace or supplement it with a shared persistent rate limiter (for example, a managed Redis/KV service or an equivalent edge/WAF rule) and monitor failed-login events. Do not describe this in-memory control as complete brute-force protection.

Rotate the shared credential in both backend and frontend environment settings if it is exposed, then redeploy both services as needed.
