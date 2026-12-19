import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession, hasSameOrigin } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

function configuration() {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;
  if (!base || !reviewerToken) return null;
  return { base, reviewerToken };
}

async function forward(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { ...init, cache: "no-store", signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(
      { ...data, ...(response.ok ? {} : { error: data.detail || data.error || "Incident service rejected the request." }) },
      { status: response.status, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Incident request timed out. Please refresh before retrying." : "Could not reach the incident service." },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(request: NextRequest) {
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;
  const config = configuration();
  if (!config) return NextResponse.json({ error: "Reviewer service is not configured on the server." }, { status: 503 });
  return forward(\`\${config.base}/api/v1/incidents\`, {
    method: "GET",
    headers: { "X-Demo-Reviewer-Token": config.reviewerToken }
  });
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;
  const config = configuration();
  if (!config) return NextResponse.json({ error: "Reviewer service is not configured on the server." }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "A valid incident payload is required." }, { status: 400 });
  }
  return forward(\`\${config.base}/api/v1/incidents\`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Demo-Reviewer-Token": config.reviewerToken
    },
    body: JSON.stringify(body)
  });
}
