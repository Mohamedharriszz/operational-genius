import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession, hasSameOrigin } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  const token = process.env.DEMO_REVIEWER_TOKEN;
  if (!base || !token) return NextResponse.json({ error: "Knowledge service is not configured on the server." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  const topK = Number(body?.top_k ?? 5);
  if (query.length < 3 || query.length > 2000 || !Number.isInteger(topK) || topK < 1 || topK > 10) {
    return NextResponse.json({ error: "Provide a query of 3–2000 characters and top_k between 1 and 10." }, { status: 422 });
  }
  try {
    const response = await fetch(base + "/api/v1/knowledge/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-Reviewer-Token": token },
      body: JSON.stringify({ query, top_k: topK }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000)
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json({ error: timeout ? "Knowledge search timed out." : "Could not reach the knowledge service." }, { status: timeout ? 504 : 502 });
  }
}
