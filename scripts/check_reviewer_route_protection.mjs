import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const protectedRoutes = [
  ["frontend/app/api/ai-operations/route.ts", "POST", true],
  ["frontend/app/api/ai-operations/approval/route.ts", "POST", true],
  ["frontend/app/api/approvals/route.ts", "GET", false],
  ["frontend/app/api/incidents/route.ts", "GET", false],
  ["frontend/app/api/incidents/route.ts", "POST", true],
  ["frontend/app/api/agent-studio/route.ts", "GET", false],
  ["frontend/app/api/agent-studio/investigate/route.ts", "POST", true],
  ["frontend/app/api/agent-studio/knowledge/search/route.ts", "POST", true],
  ["frontend/app/api/agent-studio/knowledge/ingest/route.ts", "POST", true],
  ["frontend/app/api/approvals/[approvalId]/decision/route.ts", "POST", true],
  ["frontend/app/api/executions/route.ts", "GET", false],
  ["frontend/app/api/incidents/[incidentKey]/history/route.ts", "GET", false],
  ["frontend/app/api/incidents/[incidentKey]/status/route.ts", "PATCH", true],
  ["frontend/app/api/shipments/[shipmentId]/route.ts", "GET", false]
];
const failures = [];
for (const [path, method, requiresOrigin] of protectedRoutes) {
  const source = readFileSync(resolve(root, "..", path), "utf8");
  if (!source.includes("requireReviewerSession")) failures.push(`${path}: missing reviewer session check`);
  if (!source.includes(`export async function ${method}(`)) failures.push(`${path}: expected ${method} handler not found`);
  if (requiresOrigin && !source.includes("hasSameOrigin")) failures.push(`${path}: missing same-origin protection`);
}
const auth = readFileSync(resolve(root, "lib/reviewer-auth.ts"), "utf8");
for (const marker of ["httpOnly: true", 'sameSite: "strict"', 'secure: process.env.NODE_ENV === "production"', "createHmac", "timingSafeEqual"]) {
  if (!auth.includes(marker)) failures.push(`reviewer-auth.ts: missing ${marker}`);
}
const incidentProxy = readFileSync(resolve(root, "app/api/incidents/route.ts"), "utf8");
for (const marker of ["requireReviewerSession", "hasSameOrigin", "DEMO_REVIEWER_TOKEN", "X-Demo-Reviewer-Token"]) {
  if (!incidentProxy.includes(marker)) failures.push(`incident proxy: missing ${marker}`);
}
for (const path of ["app/api/agent-studio/investigate/route.ts", "app/api/agent-studio/knowledge/search/route.ts", "app/api/agent-studio/knowledge/ingest/route.ts"]) {
  const source = readFileSync(resolve(root, path), "utf8");
  for (const marker of ["requireReviewerSession", "hasSameOrigin", "DEMO_REVIEWER_TOKEN", "X-Demo-Reviewer-Token"]) {
    if (!source.includes(marker)) failures.push(`${path}: missing ${marker}`);
  }
}
const agentStudio = readFileSync(resolve(root, "app/api/agent-studio/route.ts"), "utf8");
for (const marker of ["requireReviewerSession", "DEMO_REVIEWER_TOKEN", "X-Demo-Reviewer-Token"]) {
  if (!agentStudio.includes(marker)) failures.push(`agent-studio proxy: missing ${marker}`);
}
const approvalProxy = readFileSync(resolve(root, "app/api/ai-operations/approval/route.ts"), "utf8");
if (!approvalProxy.includes("X-Demo-Reviewer-Token")) failures.push("approval proxy: missing backend reviewer token forwarding");

const login = readFileSync(resolve(root, "app/api/auth/login/route.ts"), "utf8");
for (const marker of ["hasSameOrigin", "verifyLoginCredential", "REVIEWER_COOKIE", "reviewerCookieOptions", "loginRateLimit", "recordFailedLogin", "clearLoginFailures", "Retry-After"]) {
  if (!login.includes(marker)) failures.push(`login route: missing ${marker}`);
}
const limiter = readFileSync(resolve(root, "lib/login-rate-limit.ts"), "utf8");
for (const marker of ["createHmac", "x-real-ip", "X-Demo-Reviewer-Token", "/api/v1/auth/rate-limit/", 'cache: "no-store"']) {
  if (!limiter.includes(marker)) failures.push("login-rate-limit.ts: missing " + marker);
}
if (limiter.includes("new Map") || limiter.includes("const attempts")) failures.push("login-rate-limit.ts: process-local limiter must not be used");
const backendLimiter = readFileSync(resolve(root, "../backend/app/auth_rate_limit_routes.py"), "utf8");
for (const marker of ["MAX_FAILURES = 5", "WINDOW_SECONDS = 900", "BLOCK_SECONDS = 900", "with_for_update", "verify_reviewer"]) {
  if (!backendLimiter.includes(marker)) failures.push("backend rate limiter: missing " + marker);
}
const logout = readFileSync(resolve(root, "app/api/auth/logout/route.ts"), "utf8");
if (!logout.includes("hasSameOrigin")) failures.push("logout route: missing same-origin protection");
const guard = readFileSync(resolve(root, "app/reviewer-auth-guard.tsx"), "utf8");
if (!guard.includes("setReady(false)")) failures.push("reviewer route guard: missing protected-navigation reset");
const home = readFileSync(resolve(root, "app/page.tsx"), "utf8");
if (!home.includes('href="/login"') || !home.includes("Reviewer sign in")) failures.push("public overview: missing reviewer sign-in entry point");
if (!guard.includes('const PUBLIC_PATHS = ["/", "/login"]')) failures.push("reviewer route guard: public overview/login allowlist changed unexpectedly");
if (failures.length) {
  console.error("Reviewer route protection audit FAILED:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Reviewer route protection audit passed: ${protectedRoutes.length} protected routes, cookie controls, login/logout origin checks, login throttling and navigation guard.`);
}
