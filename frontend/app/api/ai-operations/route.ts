import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function backendBase() {
  return process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
}

export async function GET() {
  const base = backendBase();
  if (!base) return NextResponse.json({ error: "Backend URL is not configured." }, { status: 503 });
  try {
    const response = await fetch(`${base}/api/v1/shipments?limit=100`, { cache: "no-store" });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: "Could not reach shipment service." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const base = backendBase();
  if (!base) return NextResponse.json({ error: "Backend URL is not configured." }, { status: 503 });
  try {
    const body = await request.json();
    const response = await fetch(`${base}/api/v1/multi-agent/investigate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store"
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: "Could not reach the multi-agent investigation service." }, { status: 502 });
  }
}
