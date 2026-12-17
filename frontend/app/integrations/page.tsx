"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, Bot, CheckCircle2, Clock3, Database, LayoutDashboard, Package, RefreshCw, ShieldCheck, Truck, Zap, Cloud, BookOpen, Route } from "lucide-react";

type Check = { name: string; status: string; detail: string; checkedAt?: string; meta?: string };
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\\/+$/, "");
const label = (s: string) => s.replace(/_/g, " ").replace(/\\b\\w/g, c => c.toUpperCase());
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
    setLoading(true); setError("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    const get = async (path: string) => {
      const r = await fetch(API + path, { cache: "no-store", signal: controller.signal });
      if (!r.ok) throw new Error(path + " returned " + r.status);
      return r.json();
    };
    const probe = async (name: string, path: string, detail: (data: any) => string, status: (data: any) => string = () => "healthy"): Promise<Check> => {
      try { const data = await get(path); return { name, status: status(data), detail: detail(data), checkedAt: data.checked_at || data.retrieved_at }; }
      catch (e) { return { name, status: "unavailable", detail: e instanceof Error ? e.message : "Health check failed" }; }
    };
    try {
      const results = await Promise.all([
        probe("Operational database", "/api/v1/shipments/summary", d => `${d.total_shipments ?? 0} shipment records · ${d.data_source || "backend"}`),
        probe("Open-Meteo Weather", "/api/v1/integrations/weather?latitude=13.0827&longitude=80.2707", d => `Live weather API · ${d.weather?.temperature_2m ?? "—"} ${d.units?.temperature_2m || "°C"} · Chennai test location`),
        probe("OSRM Routing", "/api/v1/integrations/routes?start_lat=13.0827&start_lon=80.2707&end_lat=12.9716&end_lon=77.5946", d => `Chennai → Bengaluru · ${d.distance_km} km · ${d.duration_minutes} min · public demo service`),
        probe("LangGraph AI agent", "/api/v1/agents/status", d => `${d.framework} · human approval required · automatic execution ${d.automatic_execution ? "enabled" : "disabled"}`, d => d.status || "unavailable"),
        probe("Knowledge retrieval", "/api/v1/knowledge/status", d => `${d.document_count} documents · ${d.chunk_count} chunks · ${d.retrieval_engine || "retrieval"}`, d => d.indexed ? "indexed" : "available"),
        probe("Observability", "/api/v1/observability/health", d => `API monitoring endpoint · ${d.service || "Operational Genius"}`, d => d.status || "unavailable"),
        probe("Integration registry", "/api/v1/integrations", d => `${(d.integrations || []).length} configured connectors listed · registry metadata`, () => "available")
      ]);
      setChecks(results);
      setUpdated(new Date().toLocaleTimeString());
      if (results.every(x => x.status === "unavailable")) setError("No integration health endpoints responded.");
    } catch {
      setError("Could not complete the integration health checks.");
    } finally { clearTimeout(timeout); running.current = false; setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const healthy = checks.filter(x => isHealthy(x.status)).length;
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Zap size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          <Link href="/" className="nav-item"><LayoutDashboard size={18}/> Overview</Link>
          <Link href="/ai-operations" className="nav-item"><Activity size={18}/> AI Operations</Link>
          <Link href="/incidents" className="nav-item"><AlertTriangle size={18}/> Incidents</Link>
          <Link href="/approvals" className="nav-item"><ShieldCheck size={18}/> Approvals</Link>
          <Link href="/shipments" className="nav-item"><Truck size={18}/> Shipments</Link>
          <Link href="/executions" className="nav-item"><Activity size={18}/> Executions</Link>
        </nav>
        <div className="nav-label second-label">MANAGEMENT</div>
        <nav><Link href="/integrations" className="nav-item active"><Package size={18}/> Integrations</Link></nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Integration health<span>v0.3.0</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> Integrations</div><div className="top-actions"><div className="demo-label">CONNECTIVITY & SYSTEM HEALTH</div></div></header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> PLATFORM CONNECTIVITY</div><h1>Integrations</h1><p>Live provider probes and backend component status. A healthy response confirms endpoint reachability, not a production SLA.</p></div>
            <div className="date-box"><Clock3 size={16}/> Checked {updated || "Checking"}</div>
          </section>
          <section className="metric-grid">
            <article className="metric-card"><div className="metric-top"><span>Healthy components</span><div className="metric-icon"><CheckCircle2 size={18}/></div></div><div className="metric-value">{healthy} / {checks.length || "—"}</div><div className="metric-change"><span>Successful health responses</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Unavailable</span><div className="metric-icon"><AlertTriangle size={18}/></div></div><div className="metric-value">{checks.filter(x=>x.status==="unavailable").length}</div><div className="metric-change"><span>Probe failures</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>AI safety</span><div className="metric-icon"><Bot size={18}/></div></div><div className="metric-value">Gated</div><div className="metric-change"><span>Human approval required</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Execution mode</span><div className="metric-icon"><ShieldCheck size={18}/></div></div><div className="metric-value">Simulation</div><div className="metric-change"><span>No external actions</span></div></article>
          </section>
          <article className="panel">
            <div className="panel-heading"><div><h2>Integration health checks</h2><p>Each provider is tested against its deployed backend endpoint.</p></div><button className="text-button" onClick={refresh} disabled={loading}><RefreshCw size={14} style={{verticalAlign:"middle",marginRight:5}}/>{loading ? "Checking..." : "Run checks"}</button></div>
            {error && <p role="alert" style={{color:"#ffaaaa"}}>{error}</p>}
            <div className="integration-list">
              {checks.map((item) => <div className="integration-row" key={item.name}>
                <div className="integration-icon">{item.name.includes("Weather") ? <Cloud size={19}/> : item.name.includes("Routing") ? <Route size={19}/> : item.name.includes("database") ? <Database size={19}/> : item.name.includes("agent") ? <Bot size={19}/> : item.name.includes("Knowledge") ? <BookOpen size={19}/> : <Activity size={19}/>}</div>
                <div className="integration-copy"><strong>{item.name}</strong><p>{item.detail}</p></div>
                <span className={"integration-status " + (isHealthy(item.status) ? "ok" : "bad")}>{label(item.status)}</span>
              </div>)}
              {checks.length===0 && <p style={{color:"#8996aa"}}>Waiting for health-check results…</p>}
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
          <footer>OPERATIONAL GENIUS · Stage 13.1 · Integration connectivity workspace · Live endpoint probes</footer>
        </div>
      </section>
    </main>
  );
}
