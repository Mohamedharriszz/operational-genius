import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession, hasSameOrigin } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ incidentKey: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;

  const apiBase = process.env.NEXT_PUBLIC_API_URL;
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;
  const { incidentKey } = await context.params;

  if (!/^INC-[A-F0-9]{10}$/.test(incidentKey)) {
    return NextResponse.json({ error: "Invalid incident ID." }, { status: 400 });
  }
  if (!apiBase || !reviewerToken) {
    return NextResponse.json({ error: "Reviewer service is not configured on the server." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const status = body?.status;
  const comment = typeof body?.comment === "string" ? body.comment.trim() : "";
  const allowed = ["new", "open", "investigating", "resolved"];
  if (!allowed.includes(status)) {
    return NextResponse.json({ error: "Choose a valid incident status." }, { status: 422 });
  }
  if (!comment || comment.length > 1000) {
    return NextResponse.json({ error: "A status-change comment (1–1000 characters) is required." }, { status: 422 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const base = apiBase.replace(/\/+$/, "");
    const response = await fetch(
      `${base}/api/v1/incidents/${encodeURIComponent(incidentKey)}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Demo-Reviewer-Token": reviewerToken
        },
        body: JSON.stringify({ status, comment }),
        cache: "no-store",
        signal: controller.signal
      }
    );
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(
      { ...data, ...(response.ok ? {} : { error: data.detail || data.error || "Backend rejected the status update." }) },
      { status: response.status }
    );
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Status update timed out. Refresh incidents before retrying." : "Could not reach the incidents backend." },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
