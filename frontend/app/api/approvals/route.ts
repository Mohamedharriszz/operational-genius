import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;

  const apiBase = process.env.NEXT_PUBLIC_API_URL;
  const reviewerToken = process.env.DEMO_REVIEWER_TOKEN;

  if (!apiBase || !reviewerToken) {
    return NextResponse.json(
      { error: "Approvals service is not configured on the server." },
      { status: 503 }
    );
  }

  const status = request.nextUrl.searchParams.get("status") || "pending";
  const headers = { "X-Demo-Reviewer-Token": reviewerToken };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const base = apiBase.replace(/\/+$/, "");
    const [requestsResponse, auditResponse] = await Promise.all([
      fetch(`${base}/api/v1/approvals/requests?status=${encodeURIComponent(status)}`, {
        headers, cache: "no-store", signal: controller.signal
      }),
      fetch(`${base}/api/v1/approvals/audit?limit=50`, {
        headers, cache: "no-store", signal: controller.signal
      })
    ]);

    if (!requestsResponse.ok || !auditResponse.ok) {
      const backendStatus = requestsResponse.status === 200 ? auditResponse.status : requestsResponse.status;
      return NextResponse.json(
        { error: backendStatus === 401 ? "Reviewer authentication failed. Check the server-side reviewer configuration." : "Backend rejected the approvals request.", backend_status: backendStatus },
        { status: backendStatus === 401 ? 401 : 502 }
      );
    }

    const [requests, audit] = await Promise.all([
      requestsResponse.json(), auditResponse.json()
    ]);
    return NextResponse.json({ requests, audit });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Approvals backend timed out. Please refresh again." : "Could not reach the approvals backend." },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
