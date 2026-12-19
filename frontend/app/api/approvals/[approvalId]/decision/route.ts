import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession, hasSameOrigin } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ approvalId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;

  const apiBase = process.env.NEXT_PUBLIC_API_URL;
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;
  const { approvalId } = await context.params;

  if (!/^\d+$/.test(approvalId)) {
    return NextResponse.json({ error: "Invalid approval ID." }, { status: 400 });
  }
  if (!apiBase || !reviewerToken) {
    return NextResponse.json({ error: "Reviewer service is not configured on the server." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const comment = typeof body?.comment === "string" ? body.comment.trim() : "";
  const decision = body?.decision;
  if (!comment) return NextResponse.json({ error: "A reviewer comment is required." }, { status: 422 });
  if (decision !== "approved" && decision !== "rejected") {
    return NextResponse.json({ error: "Decision must be approved or rejected." }, { status: 422 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const base = apiBase.replace(/\/+$/, "");
    const response = await fetch(`${base}/api/v1/approvals/requests/${approvalId}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-Reviewer-Token": reviewerToken },
      body: JSON.stringify({ decision, comment }),
      cache: "no-store",
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(
      { ...data, ...(response.ok ? {} : { error: data.detail || data.error || "Backend rejected the decision." }) },
      { status: response.status }
    );
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Decision request timed out. Refresh the queue before retrying." : "Could not reach the approvals backend." },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
