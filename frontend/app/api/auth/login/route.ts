import { NextRequest, NextResponse } from "next/server";
import { createReviewerSession, hasSameOrigin, reviewerCookieOptions, verifyLoginCredential, REVIEWER_COOKIE } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!process.env.DEMO_REVIEWER_TOKEN) return NextResponse.json({ error: "Reviewer login is not configured on the server." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const credential = typeof body?.credential === "string" ? body.credential : "";
  if (!verifyLoginCredential(credential)) {
    return NextResponse.json({ error: "The reviewer credential is incorrect." }, { status: 401 });
  }
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(REVIEWER_COOKIE, createReviewerSession(), reviewerCookieOptions);
  return response;
}
