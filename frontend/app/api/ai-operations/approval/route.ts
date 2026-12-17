import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!base) return NextResponse.json({ error: "Backend URL is not configured." }, { status: 503 });
  try {
    const body = await request.json();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`${base}/api/v1/approvals/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: controller.signal
      });
      const raw = await response.text();
      let data: Record<string, unknown>;
      try { data = JSON.parse(raw); }
      catch { data = { error: raw || "Backend returned an unreadable response." }; }
      return NextResponse.json(data, { status: response.status });
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json({
      error: timedOut
        ? "Approval request timed out. Its outcome may be uncertain; check the Approvals page before retrying."
        : "Could not submit the approval request."
    }, { status: timedOut ? 504 : 502 });
  }
}
