import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ incidentKey: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;

  const apiBase = process.env.NEXT_PUBLIC_API_URL;
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;
  const { incidentKey } = await context.params;

  if (!/^INC-[A-F0-9]{10}$/.test(incidentKey)) {
    return NextResponse.json({ error: "Invalid incident ID." }, { status: 400 });
  }
  if (!apiBase || !reviewerToken) {
    return NextResponse.json({ error: "Incident history is not configured on the server." }, { status: 503 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const base = apiBase.replace(/\/+$/, "");
    const response = await fetch(
      `${base}/api/v1/incidents/${encodeURIComponent(incidentKey)}/history`,
      {
        headers: { "X-Demo-Reviewer-Token": reviewerToken },
        cache: "no-store",
        signal: controller.signal
      }
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { error: body.detail || "Backend rejected the incident history request." },
        { status: response.status }
      );
    }
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Incident history request timed out. Try again." : "Could not reach the incidents backend." },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
