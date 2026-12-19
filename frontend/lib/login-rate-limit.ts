import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";

type RateLimitResult = { limited: boolean; retryAfter: number };

function clientKey(request: NextRequest, token: string) {
  const ip = request.headers.get("x-real-ip")?.trim() || "unknown";
  return createHmac("sha256", token).update("operational-genius:reviewer-login-ip:" + ip).digest("hex");
}

async function requestLimiter(action: "check" | "failure" | "clear", request: NextRequest, token: string) {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!base || !token) throw new Error("Reviewer login protection is not configured.");
  const response = await fetch(base + "/api/v1/auth/rate-limit/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Demo-Reviewer-Token": token },
    body: JSON.stringify({ client_key: clientKey(request, token) }),
    cache: "no-store",
    signal: AbortSignal.timeout(5000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) throw new Error("Reviewer credentials differ between the frontend and backend services.");
    throw new Error("Shared login protection is unavailable (HTTP " + response.status + ").");
  }
  return data;
}

export async function loginRateLimit(request: NextRequest, token: string): Promise<RateLimitResult> {
  const data = await requestLimiter("check", request, token);
  return { limited: data.limited === true, retryAfter: Math.max(0, Number(data.retry_after_seconds) || 0) };
}
export async function recordFailedLogin(request: NextRequest, token: string) {
  return requestLimiter("failure", request, token);
}
export async function clearLoginFailures(request: NextRequest, token: string) {
  return requestLimiter("clear", request, token);
}
