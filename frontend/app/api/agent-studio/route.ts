import { NextRequest, NextResponse } from "next/server";
import { requireReviewerSession } from "@/lib/reviewer-auth";

export const dynamic = "force-dynamic";

function config() {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  const token = process.env.DEMO_REVIEWER_TOKEN;
  return base && token ? { base, token } : null;
}

async function readJson(url: string, token: string) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { "X-Demo-Reviewer-Token": token },
    signal: AbortSignal.timeout(12000)
  });
  const body = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, body };
}

export async function GET(request: NextRequest) {
  const authFailure = requireReviewerSession(request);
  if (authFailure) return authFailure;
  const settings = config();
  if (!settings) return NextResponse.json({ error: "Agent Studio is not configured on the server." }, { status: 503 });

  const endpoints = [
    ["agentStatus", settings.base + "/api/v1/agents/status"],
    ["workflowStatus", settings.base + "/api/v1/multi-agent/status"],
    ["knowledge", settings.base + "/api/v1/knowledge/status"],
    ["shipments", settings.base + "/api/v1/shipments?limit=100"]
  ] as const;
  const results = await Promise.all(endpoints.map(async ([key, url]) => {
    try {
      const result = await readJson(url, settings.token);
      return [key, result] as const;
    } catch {
      return [key, { ok: false, status: 502, body: null }] as const;
    }
  }));
  const payload: Record<string, unknown> = { errors: {} };
  for (const [key, result] of results) {
    if (result.ok) payload[key] = result.body;
    else (payload.errors as Record<string, number>)[key] = result.status;
  }
  if (!payload.agentStatus && !payload.workflowStatus && !payload.knowledge && !payload.shipments) {
    return NextResponse.json({ error: "Agent Studio backend services are unavailable.", errors: payload.errors }, { status: 502 });
  }
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}
