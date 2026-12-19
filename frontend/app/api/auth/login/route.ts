import { NextRequest, NextResponse } from "next/server";
import { createReviewerSession, hasSameOrigin, reviewerCookieOptions, verifyLoginCredential, REVIEWER_COOKIE } from "@/lib/reviewer-auth";
import { clearLoginFailures, loginRateLimit, recordFailedLogin } from "@/lib/login-rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const token = process.env.DEMO_REVIEWER_TOKEN;
  if (!token) return NextResponse.json({ error: "Reviewer login is not configured on the server." }, { status: 503 });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4096) return NextResponse.json({ error: "Login request is too large." }, { status: 413 });

  let rateLimit;
  try {
    rateLimit = await loginRateLimit(request, token);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Shared login protection is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  if (rateLimit.limited) {
    return NextResponse.json({ error: "Too many failed sign-in attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter), "Cache-Control": "no-store" } });
  }

  const body = await request.json().catch(() => null);
  const credential = typeof body?.credential === "string" && body.credential.length <= 1024 ? body.credential : "";
  if (!verifyLoginCredential(credential)) {
    try {
      await recordFailedLogin(request, token);
    } catch {
      return NextResponse.json({ error: "Could not record the failed attempt. Login protection is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: "The reviewer credential is incorrect." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  try {
    await clearLoginFailures(request, token);
  } catch {
    return NextResponse.json({ error: "Could not reset login protection. Please try again." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const response = NextResponse.json({ authenticated: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(REVIEWER_COOKIE, createReviewerSession(), reviewerCookieOptions);
  return response;
}
