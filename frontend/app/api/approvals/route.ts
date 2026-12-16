import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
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

  try {
    const base = apiBase.replace(/\/+$/, "");
    const [requestsResponse, auditResponse] = await Promise.all([
      fetch(`${base}/api/v1/approvals/requests?status=${encodeURIComponent(status)}`, { headers, cache: "no-store" }),
      fetch(`${base}/api/v1/approvals/audit?limit=50`, { headers, cache: "no-store" })
    ]);

    if (!requestsResponse.ok || !auditResponse.ok) {
      return NextResponse.json(
        { error: "Backend rejected the approvals request.", backend_status: requestsResponse.status === 200 ? auditResponse.status : requestsResponse.status },
        { status: requestsResponse.status === 401 || auditResponse.status === 401 ? 401 : 502 }
      );
    }

    const [requests, audit] = await Promise.all([requestsResponse.json(), auditResponse.json()]);
    return NextResponse.json({ requests, audit });
  } catch {
    return NextResponse.json({ error: "Could not reach the approvals backend." }, { status: 502 });
  }
}
