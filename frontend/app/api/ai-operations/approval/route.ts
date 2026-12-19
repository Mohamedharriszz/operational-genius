import { NextRequest, NextResponse, after } from "next/server";
import { emitLog, flushLogs } from "@/lib/posthog-logs";
import { requireReviewerSession, hasSameOrigin } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;
  if (!base || !reviewerToken) return NextResponse.json({ error: "Reviewer service is not configured on the server." }, { status: 503 });
  try {
    const body = await request.json();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`${base}/api/v1/approvals/requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Demo-Reviewer-Token": reviewerToken
        },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: controller.signal
      });
      const raw = await response.text();
      let data: Record<string, unknown>;
      try { data = JSON.parse(raw); }
      catch { data = { error: raw || "Backend returned an unreadable response." }; }
      emitLog(response.ok ? "info" : "warn", "approval request submitted", {
        endpoint: "/api/ai-operations/approval",
        upstream_status: response.status
      });
      after(flushLogs);
      return NextResponse.json(data, { status: response.status });
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    emitLog("error", timedOut ? "approval request timed out" : "approval request failed", {
      endpoint: "/api/ai-operations/approval"
    });
    after(flushLogs);
    return NextResponse.json({
      error: timedOut
        ? "Approval request timed out. Its outcome may be uncertain; check the Approvals page before retrying."
        : "Could not submit the approval request."
    }, { status: timedOut ? 504 : 502 });
  }
}
