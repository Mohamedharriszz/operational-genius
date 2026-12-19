"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Activity, AlertTriangle, Bot, CheckCircle2, Clock3, Database, Package, RefreshCw, ShieldCheck, Zap, Cloud, BookOpen, Route } from "lucide-react";

type Check = { name: string; status: string; detail: string; checkedAt?: string };
type ApiData = Record<string, unknown>;
const asRecord = (value: unknown): ApiData => value && typeof value === "object" ? value as ApiData : {};
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const label = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
const isHealthy = (s: string) => ["healthy", "available", "connected", "ready", "indexed"].includes(s.toLowerCase());

export default function IntegrationsPage() {
  const [checks, setChecks] = useState<Check[]>([]);
  const [updated, setUpdated] = useState("");
  const [loading, setLoading] = useState(false);
  const running = useRef(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setLoading(true);
    setError("");
    const definitions = [
      { name: "Operational database", path: "/api/v1/shipments/summary", detail: (d: ApiData) => `${String(d.total_shipments ?? 0)} shipment records · ${String(d.data_source || "backend")}` },
      { name: "Open-Meteo Weather", path: "/api/weather?latitude=13.0827&longitude=80.2707", local: true, detail: (d: ApiData) => { const weather = asRecord(d.weather); const units = asRecord(d.units); return `${String(d.source || "Weather provider")} · ${String(weather.temperature_2m ?? "—")} ${String(units.temperature_2m || "°C")} · Chennai test location · cached proxy`; }, status: (d: ApiData) => String(d.provider_status || "unavailable") },
      { name: "OSRM Routing", path: "/api/v1/integrations/routes?start_lat=13.0827&start_lon=80.2707&end_lat=12.9716&end_lon=77.5946", detail: (d: ApiData) => `Chennai → Bengaluru · ${String(d.distance_km ?? "—")} km · ${String(d.duration_minutes ?? "—")} min · public demo service` },
      { name: "LangGraph AI agent", path: "/api/v1/agents/status", detail: (d: ApiData) => `${String(d.framework || d.agent || "Agent framework")} · human approval required · automatic execution ${d.automatic_execution ? "enabled" : "disabled"}`, status: (d: ApiData) => String(d.status || "unavailable") },
      { name: "Knowledge retrieval", path: "/api/integration-health/knowledge", local: true, detail: (d: ApiData) => `${String(d.document_count ?? 0)} documents · ${String(d.chunk_count ?? 0)} chunks · ${String(d.retrieval_engine || "retrieval")}`, status: (d: ApiData) => d.indexed ? "indexed" : "available" },
      { name: "Observability", path: "/api/v1/observability/health", detail: (d: ApiData) => `API monitoring endpoint · ${String(d.service || "Operational Genius")}`, status: (d: ApiData) => String(d.status || "unavailable") },
      { name: "Provider telemetry", path: "/api/v1/observability/providers", detail: (d: ApiData) => { const providers = asRecord(d.providers); return `${Object.keys(providers).length} provider groups · process-local counters`; }, status: () => "available" },
      { name: "Integration registry", path: "/api/v1/integrations", detail: (d: ApiData) => `${Array.isArray(d.integrations) ? d.integrations.length : 0} configured connectors listed · registry metadata`, status: () => "available" }
    ];
    setChecks(definitions.map(item => ({ name: item.name, status: "checking", detail: "Checking endpoint…" })));
    const probe = async (item: typeof definitions[number]): Promise<Check> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const endpoint = "local" in item && item.local ? item.path : API + item.path;
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        if (!response.ok) {
          const failure = asRecord(await response.json().catch(() => ({})));
          throw new Error(String(failure.detail || `HTTP ${response.status}`));
        }
        const data = asRecord(await response.json());
        return {
          name: item.name,
          status: item.status ? item.status(data) : "healthy",
          detail: item.detail(data),
          checkedAt: typeof data.checked_at === "string" ? data.checked_at : typeof data.retrieved_at === "string" ? data.retrieved_at : undefined
        };
      } catch (e) {
        return { name: item.name, status: "unavailable", detail: e instanceof Error && e.name === "AbortError" ? "Timed out after 10 seconds" : e instanceof Error ? e.message : "Health check failed" };
      } finally {
        clearTimeout(timeout);
      }
    };
    try {
      const results = await Promise.all(definitions.map(async (item, index) => {
        const result = await probe(item);
        setChecks(current => current.map((check, i) => i === index ? result : check));
        return result;
      }));
      setUpdated(new Date().toLocaleTimeString());
      setError(results.some(result => result.status === "unavailable")
        ? "One or more endpoints did not respond. Check the details above and retry."
        : "");
    } finally {
      running.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const healthy = checks.filter(x => isHealthy(x.status)).length;
  return (
    <main className="app-shell integrations-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Zap size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item" href="/shipments">Shipments</Link>
          <Link className="nav-item" href="/incidents">Incidents</Link>
          <Link className="nav-item" href="/ai-operations">AI Operations</Link>
          <Link className="nav-item" href="/agent-studio">Agent Studio</Link>
          <Link className="nav-item" href="/approvals">Approvals</Link>
          <Link className="nav-item" href="/executions">Executions</Link>
          <Link className="nav-item active" href="/integrations" aria-current="page">Integrations</Link>
          <Link className="nav-item" href="/analytics">Analytics</Link>
        </nav>
        <div className="nav-label second-label">MANAGEMENT</div>
        <nav><Link href="/integrations" className="nav-item active"><Package size={18}/> Integrations</Link></nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Integration health<span>DEMO BUILD</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> Integrations</div><div className="top-actions"><div className="demo-label">CONNECTIVITY & SYSTEM HEALTH</div></div></header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> PLATFORM CONNECTIVITY</div><h1>Integrations</h1><p>Live provider probes and backend component status. A healthy response confirms endpoint reachability, not a production SLA.</p></div>
            <div className="date-box"><Clock3 size={16}/> Checked {updated || "Checking"}</div>
          </section>
          <section className="metric-grid">
            <article className="metric-card"><div className="metric-top"><span>Healthy / available</span><div className="metric-icon"><CheckCircle2 size={18}/></div></div><div className="metric-value">{healthy} / {checks.length || "—"}</div><div className="metric-change"><span>Reachable components and metadata endpoints</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Unavailable</span><div className="metric-icon"><AlertTriangle size={18}/></div></div><div className="metric-value">{checks.filter(x=>x.status==="unavailable").length}</div><div className="metric-change"><span>Probe failures</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>AI safety</span><div className="metric-icon"><Bot size={18}/></div></div><div className="metric-value">Gated</div><div className="metric-change"><span>Human approval required</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Execution mode</span><div className="metric-icon"><ShieldCheck size={18}/></div></div><div className="metric-value">Simulation</div><div className="metric-change"><span>No external actions</span></div></article>
          </section>
          <article className="panel">
            <div className="panel-heading"><div><h2>Integration health checks</h2><p>Backend components are checked through Render; weather uses a cached server-side Vercel proxy.</p></div><button className="text-button" onClick={refresh} disabled={loading}><RefreshCw size={14} style={{verticalAlign:"middle",marginRight:5}}/>{loading ? "Checking..." : "Run checks"}</button></div>
            {error && <p role="alert" className="app-error">{error}</p>}
            <div className="integration-list">
              {checks.map((item) => <div className="integration-row" key={item.name}>
                <div className="integration-icon">{item.name.includes("Weather") ? <Cloud size={19}/> : item.name.includes("Routing") ? <Route size={19}/> : item.name.includes("database") ? <Database size={19}/> : item.name.includes("agent") ? <Bot size={19}/> : item.name.includes("Knowledge") ? <BookOpen size={19}/> : <Activity size={19}/>}</div>
                <div className="integration-copy"><strong>{item.name}</strong><p>{item.detail}</p></div>
                <span className={"integration-status " + (isHealthy(item.status) ? "ok" : "bad")}>{item.status === "checking" ? "Checking" : label(item.status)}</span>
              </div>)}
              {checks.length===0 && <p className="app-muted-note">Waiting for health-check results…</p>}
            </div>
            <div className="recommendation-foot"><CheckCircle2 size={15}/> Read-only diagnostics · No operational action executed</div>
          </article>
          <section className="bottom-grid" style={{marginTop:17}}>
            <article className="panel"><div className="panel-heading"><div><h2>Provider notes</h2><p>Integration limitations and data provenance</p></div></div>
              <div className="health-row"><span>Weather / Geocoding</span><strong>Open-Meteo · public API</strong></div>
              <div className="health-row"><span>Route estimates</span><strong>OSRM · public demo server</strong></div>
              <div className="health-row"><span>Shipment records</span><strong>Configured database</strong></div>
              <div className="health-row"><span>Policy retrieval</span><strong>BM25 lexical search</strong></div>
            </article>
            <article className="panel"><div className="panel-heading"><div><h2>Governance controls</h2><p>Safety remains enforced independently of connectivity</p></div><ShieldCheck size={19}/></div>
              <div className="recommendation"><div className="recommendation-icon"><AlertTriangle size={18}/></div><div><strong>Human approval required</strong><p>Agent suggestions do not execute external actions. Approved operations remain simulation-only. Public provider endpoints have no guaranteed production SLA.</p></div></div>
              <div className="recommendation-foot"><CheckCircle2 size={15}/> Approval gate active · Simulation only</div>
            </article>
          </section>
          <footer>OPERATIONAL GENIUS · DEMO ENVIRONMENT · Observability & provider telemetry · Provider health checks</footer>
        </div>
      </section>
    </main>
  );
}
