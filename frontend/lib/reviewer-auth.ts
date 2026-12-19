import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const REVIEWER_COOKIE = "og_reviewer_session";
const SESSION_SECONDS = 8 * 60 * 60;

function secret() {
  return process.env.DEMO_REVIEWER_TOKEN || "";
}
function signature(expiresAt: number, key: string) {
  return createHmac("sha256", key).update(`operational-genius:${expiresAt}`).digest("base64url");
}
export function verifyLoginCredential(candidate: string) {
  const expected = secret();
  if (!expected || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function createReviewerSession() {
  const key = secret();
  if (!key) throw new Error("Reviewer authentication is not configured.");
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${expiresAt}.${signature(expiresAt, key)}`;
}
export function isReviewerSessionValid(value?: string) {
  const key = secret();
  if (!key || !value) return false;
  const [rawExpiry, supplied, extra] = value.split(".");
  if (!rawExpiry || !supplied || extra !== undefined || !/^\d+$/.test(rawExpiry)) return false;
  const expiresAt = Number(rawExpiry);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + SESSION_SECONDS + 60) return false;
  const expected = Buffer.from(signature(expiresAt, key));
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export function requireReviewerSession(request: NextRequest) {
  if (!isReviewerSessionValid(request.cookies.get(REVIEWER_COOKIE)?.value)) {
    return NextResponse.json({ error: "Reviewer sign-in required.", code: "REVIEWER_AUTH_REQUIRED" }, { status: 401 });
  }
  return null;
}
export function hasValidReviewerSession(request: NextRequest) {
  return isReviewerSessionValid(request.cookies.get(REVIEWER_COOKIE)?.value);
}
export function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}
export const reviewerCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: SESSION_SECONDS
};
