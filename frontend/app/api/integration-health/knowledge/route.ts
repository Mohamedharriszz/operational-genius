import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;

  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\\/+$/, "");
  const token = process.env.DEMO_REVIEWER_TOKEN;
  if (!base || !token) {
    return NextResponse.json(
      { error: "Knowledge health check is not configured on the server." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(base + "/api/v1/knowledge/status", {
      headers: { "X-Demo-Reviewer-Token": token },
      cache: "no-store",
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Knowledge health check timed out." : "Could not reach the knowledge service." },
      { status: timedOut ? 504 : 502, headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    clearTimeout(timeout);
  }
}
