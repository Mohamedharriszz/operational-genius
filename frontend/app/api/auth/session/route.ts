import { NextRequest, NextResponse } from "next/server";
import { hasValidReviewerSession } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: hasValidReviewerSession(request) }, { headers: { "Cache-Control": "no-store" } });
}
