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
      { error: "Execution monitoring is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const base = apiBase.replace(/\/+$/, "");
    const response = await fetch(`${base}/api/v1/execution/status`, {
      headers: { "X-Demo-Reviewer-Token": reviewerToken },
      cache: "no-store"
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Backend rejected the execution monitoring request.", backend_status: response.status },
        { status: response.status === 401 ? 401 : 502 }
      );
    }

    return NextResponse.json(await response.json());
  } catch {
    return NextResponse.json(
      { error: "Could not reach the execution monitoring backend." },
      { status: 502 }
    );
  }
}
