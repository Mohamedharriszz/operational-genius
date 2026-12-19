import { NextRequest, NextResponse, after } from "next/server";
import { emitLog, flushLogs } from "@/lib/posthog-logs";
import { requireReviewerSession, hasSameOrigin } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

function backendBase() {
  return process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
}

export async function GET() {
  const base = backendBase();
  if (!base) return NextResponse.json({ error: "Backend URL is not configured." }, { status: 503 });
  try {
    const response = await fetch(`${base}/api/v1/shipments?limit=100`, { cache: "no-store" });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: "Could not reach shipment service." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;

  const base = backendBase();
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;
  if (!base || !reviewerToken) {
    return NextResponse.json(
      { error: "AI Operations is not configured on the server." },
      { status: 503 }
    );
  }
  try {
    const body = await request.json();
    const response = await fetch(`${base}/api/v1/multi-agent/investigate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Demo-Reviewer-Token": reviewerToken
      },
      body: JSON.stringify(body),
      cache: "no-store"
    });
    const data = await response.json();
    emitLog(response.ok ? "info" : "warn", "multi-agent investigation responded", {
      endpoint: "/api/ai-operations",
      upstream_status: response.status
    });
    after(flushLogs);
    return NextResponse.json(data, { status: response.status });
  } catch {
    emitLog("error", "multi-agent investigation service unreachable", { endpoint: "/api/ai-operations" });
    after(flushLogs);
    return NextResponse.json({ error: "Could not reach the multi-agent investigation service." }, { status: 502 });
  }
}
