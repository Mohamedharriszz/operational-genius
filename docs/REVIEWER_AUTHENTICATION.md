# Reviewer authentication

Operational Genius protects reviewer-only pages and API proxy routes with a server-verified session.

## Configuration

The frontend server must have `DEMO_REVIEWER_TOKEN` configured as a server-only environment variable. Set it in the Vercel project environment settings to the **same value** used by the Render backend.

- Do not prefix it with `NEXT_PUBLIC_`.
- Do not put the value in source code, a committed `.env` file, screenshots, issues, or chat.
- Configure the environments in which reviewer access is required (Production and Preview as appropriate), then redeploy through the normal approved release process.
- The login form at `/login` accepts this credential. The server verifies it and issues an eight-hour signed session cookie.
- The cookie is HttpOnly, SameSite=Strict, Secure in production, and scoped to `/`. The reviewer token itself is never returned to the browser or stored in localStorage/sessionStorage.
- Protected API routes independently verify the signed session. Mutating routes also require a same-origin request.
- Sign out clears the session cookie.

If the frontend variable is missing, login returns a configuration error rather than silently falling back to an unauthenticated proxy.

## Scope and limitations

This is a shared reviewer-credential gate for the demo environment, not individual user accounts, SSO, or a full identity provider. Anyone who knows the shared reviewer credential can sign in. Rotate the shared credential in both backend and frontend environment settings if it is exposed, then redeploy both services as needed.
