#!/usr/bin/env python3
"""Read-only smoke checks for a deployed Operational Genius API."""

import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


BASE_URL = os.getenv(
    "API_BASE_URL", "https://operational-genius.onrender.com"
).rstrip("/")
REVIEWER_TOKEN = os.getenv("DEMO_REVIEWER_TOKEN", "").strip()
TIMEOUT_SECONDS = 15


def request(path):
    headers = {"Accept": "application/json"}
    if REVIEWER_TOKEN:
        headers["X-Demo-Reviewer-Token"] = REVIEWER_TOKEN
    req = Request(BASE_URL + path, headers=headers, method="GET")
    try:
        with urlopen(req, timeout=TIMEOUT_SECONDS) as response:
            return response.status, response.read()
    except HTTPError as exc:
        return exc.code, exc.read()
    except (URLError, TimeoutError) as exc:
        raise RuntimeError(f"Request failed for {path}: {type(exc).__name__}") from exc


def main():
    checks = [
        ("/health", "public"),
        ("/api/v1/shipments", "public"),
        ("/api/v1/shipments/summary", "public"),
        ("/api/v1/incidents", "public"),
        ("/api/v1/integrations", "public"),
        ("/api/v1/observability/metrics", "public"),
        ("/api/v1/knowledge/status", "reviewer"),
        ("/api/v1/approvals/requests", "reviewer"),
        ("/api/v1/execution/status", "reviewer"),
        ("/api/v1/integrations/webhooks/events", "reviewer"),
    ]
    failures = 0
    print(f"Operational Genius API smoke test: {BASE_URL}")
    print("Reviewer token supplied:", "yes" if REVIEWER_TOKEN else "no")

    for path, access in checks:
        try:
            status, body = request(path)
            if access == "public":
                passed = status == 200
                detail = "HTTP 200 expected"
            elif REVIEWER_TOKEN:
                passed = status == 200
                detail = "authenticated HTTP 200 expected"
            else:
                passed = status in (401, 503)
                detail = "protected endpoint correctly denies anonymous access"
            if passed:
                try:
                    payload = json.loads(body) if body else {}
                    if path == "/health":
                        passed = payload.get("status") == "healthy"
                        detail = "health payload reports healthy"
                except json.JSONDecodeError:
                    passed = False
                    detail = "response was not valid JSON"
            print(f"{'PASS' if passed else 'FAIL'} {path} — {detail} (HTTP {status})")
            if not passed:
                failures += 1
        except RuntimeError as exc:
            print(f"FAIL {path} — {exc}")
            failures += 1

    print(f"\nResult: {len(checks) - failures}/{len(checks)} checks passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
