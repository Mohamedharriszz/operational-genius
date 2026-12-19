import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession, hasSameOrigin } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  const token = process.env.DEMO_REVIEWER_TOKEN;
  if (!base || !token) return NextResponse.json({ error: "Agent service is not configured on the server." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const shipmentId = typeof body?.shipment_id === "string" ? body.shipment_id.trim() : "";
  const concern = typeof body?.concern === "string" ? body.concern : "";
  if (!shipmentId || shipmentId.length > 100 || concern.length > 1000) {
    return NextResponse.json({ error: "A valid shipment ID and concern are required." }, { status: 422 });
  }
  try {
    const response = await fetch(base + "/api/v1/multi-agent/investigate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-Reviewer-Token": token },
      body: JSON.stringify({ shipment_id: shipmentId, concern }),
      cache: "no-store",
      signal: AbortSignal.timeout(60000)
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json({ error: timeout ? "Agent workflow timed out. Check the run status before retrying." : "Could not reach the agent service." }, { status: timeout ? 504 : 502 });
  }
}
