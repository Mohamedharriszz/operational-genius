import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ shipmentId: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;

  const apiBase = process.env.NEXT_PUBLIC_API_URL;
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;

  if (!apiBase || !reviewerToken) {
    return NextResponse.json(
      { error: "Shipment detail is not configured on the server." },
      { status: 503 }
    );
  }

  const { shipmentId } = await context.params;
  if (!shipmentId || shipmentId.length > 100) {
    return NextResponse.json({ error: "A valid shipment ID is required." }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const base = apiBase.replace(/\/+$/, "");
    const response = await fetch(
      `${base}/api/v1/shipments/${encodeURIComponent(shipmentId)}/detail`,
      {
        headers: { "X-Demo-Reviewer-Token": reviewerToken },
        cache: "no-store",
        signal: controller.signal
      }
    );

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const status = response.status === 401 ? 401 :
        response.status === 404 ? 404 :
        response.status === 503 ? 503 : 502;
      return NextResponse.json(
        { error: body.detail || "Backend rejected the shipment detail request." },
        { status }
      );
    }

    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Shipment detail request timed out. Try again." : "Could not reach the shipment backend." },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
