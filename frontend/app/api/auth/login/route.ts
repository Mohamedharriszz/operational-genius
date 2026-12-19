import { NextRequest, NextResponse } from "next/server";
import { createReviewerSession, hasSameOrigin, reviewerCookieOptions, verifyLoginCredential, REVIEWER_COOKIE } from "@/lib/reviewer-auth";
import { clearLoginFailures, loginRateLimit, recordFailedLogin } from "@/lib/login-rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!process.env.DEMO_REVIEWER_TOKEN) return NextResponse.json({ error: "Reviewer login is not configured on the server." }, { status: 503 });

  const rateLimit = loginRateLimit(request);
  if (rateLimit.limited) {
    return NextResponse.json(
      { error: "Too many failed sign-in attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter), "Cache-Control": "no-store" } }
    );
  }

  const body = await request.json().catch(() => null);
  const credential = typeof body?.credential === "string" ? body.credential : "";
  if (!verifyLoginCredential(credential)) {
    recordFailedLogin(request);
    return NextResponse.json({ error: "The reviewer credential is incorrect." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  clearLoginFailures(request);
  const response = NextResponse.json({ authenticated: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(REVIEWER_COOKIE, createReviewerSession(), reviewerCookieOptions);
  return response;
}
