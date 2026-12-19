import { NextRequest } from "next/server";

const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const MAX_ENTRIES = 10_000;

type AttemptState = { failures: number[]; blockedUntil: number };
const attempts = new Map<string, AttemptState>();

function clientKey(request: NextRequest) {
  const ip = request.headers.get("x-real-ip")?.trim()
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  return ip.slice(0, 128);
}

function prune(now: number) {
  for (const [key, state] of attempts) {
    state.failures = state.failures.filter((timestamp) => now - timestamp < WINDOW_MS);
    if (state.blockedUntil <= now && state.failures.length === 0) attempts.delete(key);
  }
  while (attempts.size > MAX_ENTRIES) {
    const oldest = attempts.keys().next().value;
    if (oldest === undefined) break;
    attempts.delete(oldest);
  }
}

export function loginRateLimit(request: NextRequest) {
  const now = Date.now();
  prune(now);
  const state = attempts.get(clientKey(request));
  if (!state || state.blockedUntil <= now) return { limited: false, retryAfter: 0 };
  return { limited: true, retryAfter: Math.max(1, Math.ceil((state.blockedUntil - now) / 1000)) };
}

export function recordFailedLogin(request: NextRequest) {
  const now = Date.now();
  prune(now);
  const key = clientKey(request);
  const state = attempts.get(key) || { failures: [], blockedUntil: 0 };
  state.failures = state.failures.filter((timestamp) => now - timestamp < WINDOW_MS);
  state.failures.push(now);
  if (state.failures.length >= MAX_FAILURES) state.blockedUntil = now + BLOCK_MS;
  attempts.delete(key);
  attempts.set(key, state);
  prune(now);
}

export function clearLoginFailures(request: NextRequest) {
  attempts.delete(clientKey(request));
}
