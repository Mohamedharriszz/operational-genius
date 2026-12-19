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
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !file.name) return NextResponse.json({ error: "Choose a PDF, TXT or Markdown file." }, { status: 422 });
  if (file.size < 1 || file.size > 15 * 1024 * 1024) return NextResponse.json({ error: "File must be between 1 byte and 15 MB." }, { status: 413 });
  const upstream = new FormData();
  upstream.append("file", file, file.name);
  try {
    const response = await fetch(base + "/api/v1/knowledge/ingest", {
      method: "POST",
      headers: { "X-Demo-Reviewer-Token": token },
      body: upstream,
      cache: "no-store",
      signal: AbortSignal.timeout(60000)
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json({ error: timeout ? "Document indexing timed out." : "Could not reach the knowledge service." }, { status: timeout ? 504 : 502 });
  }
}
