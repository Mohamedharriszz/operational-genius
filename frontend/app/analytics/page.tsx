"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, AlertTriangle, BarChart3, Bot, CheckCircle2, Clock3,
  LayoutDashboard, Package, RefreshCw, ShieldCheck, Truck, Zap
} from "lucide-react";

type ShipmentSummary = {
  total_shipments?: number;
  by_status?: Record<string, number>;
  data_source?: string;
};
type Incident = { incident_key?: string; severity?: string; status?: string };
type Metrics = {
  generated_at?: string;
  uptime_seconds?: number;
  persistence?: "database" | "process_local_fallback" | string;
  retention_days?: number;
  ai_calls_scope?: string;
  requests?: {
    total?: number;
    errors?: number;
    error_rate_percent?: number;
    average_latency_ms?: number;
    status_codes?: Record<string, number>;
    paths?: Record<string, number>;
  };
  ai_calls?: Record<string, number>;
};
type History = { persistence?: string; days?: number; data?: Array<{ date: string; requests: number; errors: number; average_latency_ms: number }> };
type Snapshot = {
  summary: ShipmentSummary | null;
  incidents: Incident[];
  metrics: Metrics | null;
  history: History | null;
  updatedAt: string;
};
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const titleCase = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : 0;
const format = (value: number) => value.toLocaleString();

function BarRow({ label, value, total, tone = "blue" }: { label: string; value: number; total: number; tone?: "blue" | "green" | "amber" | "red" }) {
  const width = total > 0 ? Math.max(value > 0 ? 2 : 0, Math.min(100, value / total * 100)) : 0;
  return (
    <div className="analytics-bar-row">
      <div className="analytics-bar-label"><span>{label}</span><strong>{format(value)}</strong></div>
      <div className="analytics-bar-track"><span className={"analytics-bar-fill " + tone} style={{ width: width + "%" }} /></div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [snapshot, setSnapshot] = useState<Snapshot>({ summary: null, incidents: [], metrics: null, history: null, updatedAt: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const endpoints = [
      { name: "shipment summary", url: API + "/api/v1/shipments/summary" },
      { name: "incidents", url: API + "/api/v1/incidents" },
      { name: "request metrics", url: API + "/api/v1/observability/metrics" },
      { name: "request history", url: API + "/api/v1/observability/metrics/history?days=7" }
    ];
    try {
      const results = await Promise.all(endpoints.map(async endpoint => {
        try {
          const response = await fetch(endpoint.url, { cache: "no-store", signal: controller.signal });
          if (!response.ok) throw new Error("HTTP " + response.status);
          return { name: endpoint.name, data: await response.json(), ok: true as const };
        } catch (cause) {
          return { name: endpoint.name, data: null, ok: false as const, reason: cause instanceof Error ? cause.message : "Request failed" };
        }
      }));
      const byName = Object.fromEntries(results.map(result => [result.name, result]));
      const failed = results.filter(result => !result.ok).map(result => result.name);
      const shipmentResult = byName["shipment summary"];
      const incidentResult = byName.incidents;
      const metricsResult = byName["request metrics"];
      const historyResult = byName["request history"];
      setSnapshot(current => ({
        summary: shipmentResult?.ok ? shipmentResult.data as ShipmentSummary : current.summary,
        incidents: incidentResult?.ok && Array.isArray(incidentResult.data.items) ? incidentResult.data.items as Incident[] : current.incidents,
        metrics: metricsResult?.ok ? metricsResult.data as Metrics : current.metrics,
        history: historyResult?.ok ? historyResult.data as History : current.history,
        updatedAt: new Date().toLocaleTimeString()
      }));
      setUnavailable(failed);
      if (failed.length === endpoints.length) setError("Analytics APIs are currently unavailable. Check the backend connection and retry.");
      else if (failed.length) setError("Some sources could not be refreshed. Previously loaded values are retained for those sources.");
    } catch (cause) {
      setError(cause instanceof Error && cause.name === "AbortError" ? "Analytics refresh timed out after 12 seconds." : "Could not refresh analytics.");
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const statuses = Object.entries(snapshot.summary?.by_status || {}).sort((a, b) => b[1] - a[1]);
  const statusTotal = statuses.reduce((sum, [, value]) => sum + number(value), 0);
  const severityCounts = ["high", "medium", "low"].map(level => ({
    level,
    count: snapshot.incidents.filter(item => String(item.severity || "").toLowerCase() === level).length
  }));
  const request = snapshot.metrics?.requests;
  const topPaths = Object.entries(request?.paths || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const requestTotal = number(request?.total);
  const delivered = number(snapshot.summary?.by_status?.delivered);
  const delayed = number(snapshot.summary?.by_status?.delayed);
  const totalShipments = number(snapshot.summary?.total_shipments);
  const deliveryRate = totalShipments ? delivered / totalShipments * 100 : 0;
  const aiEvents = Object.entries(snapshot.metrics?.ai_calls || {});

  return (
    <main className="app-shell analytics-page">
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
          <Link className="nav-item" href="/integrations">Integrations</Link>
          <Link className="nav-item active" href="/analytics" aria-current="page">Analytics</Link>
        </nav>
        <div className="nav-label second-label">MANAGEMENT</div>
        <nav>
          <Link href="/integrations" className="nav-item"><Package size={18}/> Integrations</Link>
          <Link href="/analytics" className="nav-item active"><BarChart3 size={18}/> Analytics</Link>
        </nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Live operational snapshot<span>v0.4.0</span></div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><Link href="/" style={{ color: "inherit", textDecoration: "none" }}>Workspace</Link><span>/</span> Analytics</div>
          <div className="top-actions"><div className="demo-label">DATABASE & API METRICS</div></div>
        </header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> OPERATIONAL INTELLIGENCE</div><h1>Analytics</h1><p>Current database and API telemetry, refreshed directly from the backend.</p></div>
            <div className="date-box"><Clock3 size={16}/> Updated {snapshot.updatedAt || "Loading"} <button className="text-button" onClick={() => void refresh()} disabled={loading} aria-label="Refresh analytics"><RefreshCw size={14} className={loading ? "animate-spin" : ""}/></button></div>
          </section>

          {error && <p role="status" className="analytics-notice">{error}{unavailable.length ? " Unavailable: " + unavailable.join(", ") + "." : ""}</p>}

          <section className="metric-grid">
            <article className="metric-card"><div className="metric-top"><span>Total Shipments</span><div className="metric-icon"><Package size={18}/></div></div><div className="metric-value">{snapshot.summary ? format(totalShipments) : "—"}</div><div className="metric-change"><span>{snapshot.summary?.data_source || "Waiting for shipment API"}</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Delivered Share</span><div className="metric-icon"><CheckCircle2 size={18}/></div></div><div className="metric-value">{snapshot.summary ? deliveryRate.toFixed(1) + "%" : "—"}</div><div className="metric-change"><span>{format(delivered)} delivered · current snapshot</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Delayed Shipments</span><div className="metric-icon"><AlertTriangle size={18}/></div></div><div className="metric-value">{snapshot.summary ? format(delayed) : "—"}</div><div className="metric-change"><span>Requires operational review</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>API Requests</span><div className="metric-icon"><Activity size={18}/></div></div><div className="metric-value">{request ? format(requestTotal) : "—"}</div><div className="metric-change"><span>{request ? number(request.errors) + " server errors · " + (snapshot.metrics?.persistence === "database" ? "database-backed" : "process-local fallback") : "Waiting for telemetry"}</span></div></article>
          </section>

          <section className="content-grid analytics-grid">
            <article className="panel">
              <div className="panel-heading"><div><h2>Shipment status distribution</h2><p>Counts from the shipment database · not a historical trend</p></div><span className="live-tag"><span/> LIVE SNAPSHOT</span></div>
              {statuses.length ? <div className="analytics-bars">{statuses.map(([status, value]) => <BarRow key={status} label={titleCase(status)} value={number(value)} total={statusTotal} tone={status === "delayed" ? "amber" : status === "delivered" ? "green" : "blue"}/>)}</div> : <p className="analytics-empty">{snapshot.summary ? "No shipment status records yet." : "Shipment summary unavailable."}</p>}
              <div className="analytics-footnote">{statusTotal} status-classified records · {totalShipments} total shipments</div>
            </article>
            <article className="panel">
              <div className="panel-heading"><div><h2>Incident severity</h2><p>Current incident register</p></div><span className="live-tag"><span/> DATABASE</span></div>
              <div className="analytics-bars">
                {severityCounts.map(item => <BarRow key={item.level} label={titleCase(item.level)} value={item.count} total={snapshot.incidents.length} tone={item.level === "high" ? "red" : item.level === "medium" ? "amber" : "green"}/>)}
              </div>
              <div className="analytics-footnote">{snapshot.incidents.length} incidents returned by the backend</div>
            </article>
          </section>

          <section className="content-grid analytics-grid">
            <article className="panel">
              <div className="panel-heading"><div><h2>API reliability</h2><p>{snapshot.metrics?.persistence === "database" ? "Database-persisted request telemetry" : "Process-local fallback telemetry"}</p></div><span className="live-tag"><span/> {snapshot.metrics?.persistence === "database" ? "DATABASE" : "FALLBACK"}</span></div>
              <div className="analytics-reliability">
                <div><span>Server error rate</span><strong>{request ? number(request.error_rate_percent).toFixed(2) + "%" : "—"}</strong></div>
                <div><span>Average latency</span><strong>{request ? number(request.average_latency_ms).toFixed(1) + " ms" : "—"}</strong></div>
                <div><span>Backend uptime</span><strong>{snapshot.metrics ? Math.floor(number(snapshot.metrics.uptime_seconds) / 3600) + "h " + Math.floor(number(snapshot.metrics.uptime_seconds) % 3600 / 60) + "m" : "—"}</strong></div>
                <div><span>Tracked incidents</span><strong>{format(snapshot.incidents.length)}</strong></div>
              </div>
              <div className="analytics-footnote">{snapshot.metrics?.persistence === "database" ? "Request totals, status codes, latency and paths persist in the database with " + number(snapshot.metrics.retention_days) + "-day retention. Uptime and AI event counters remain process-local." : "Database metrics are unavailable; request figures are a process-local fallback and reset on restart."}</div>
            </article>
            <article className="panel">
              <div className="panel-heading"><div><h2>Most requested API paths</h2><p>Top paths observed by the current process</p></div></div>
              {topPaths.length ? <div className="analytics-bars">{topPaths.map(([path, value]) => <BarRow key={path} label={path} value={number(value)} total={Math.max(...topPaths.map(([, count]) => count), 1)}/>)}</div> : <p className="analytics-empty">{request ? "No API requests recorded yet." : "Request telemetry unavailable."}</p>}
            </article>
          </section>

          {aiEvents.length > 0 && <article className="panel analytics-ai-panel">
            <div className="panel-heading"><div><h2>AI runtime events</h2><p>{snapshot.metrics?.ai_calls_scope || "Process-local agent and LLM event counters"}</p></div><span className="live-tag"><span/> PROCESS METRICS</span></div>
            <div className="analytics-ai-grid">{aiEvents.map(([event, count]) => <div key={event}><span>{titleCase(event)}</span><strong>{format(number(count))}</strong></div>)}</div>
          </article>}

          <article className="panel analytics-ai-panel">
            <div className="panel-heading"><div><h2>7-day API request trend</h2><p>Daily aggregates from persisted request records · days without traffic are omitted</p></div><span className="live-tag"><span/> DATABASE HISTORY</span></div>
            {snapshot.history?.persistence === "database" && snapshot.history.data?.length ? (
              <div className="analytics-bars">{snapshot.history.data.map(day => <div key={day.date}>
                <BarRow label={day.date} value={day.requests} total={Math.max(...snapshot.history!.data!.map(item => item.requests), 1)} />
                <div className="analytics-footnote">{day.errors} server errors · {day.average_latency_ms.toFixed(1)} ms average latency</div>
              </div>)}</div>
            ) : <p className="analytics-empty">{snapshot.history ? "No persisted request history in this window yet." : "Historical request metrics unavailable."}</p>}
          </article>

          <footer>OPERATIONAL GENIUS · STAGE 14 · ANALYTICS WORKSPACE</footer>
          <p className="analytics-disclaimer">Shipment and incident figures are current database snapshots. API request metrics use database persistence when available; uptime and AI event counters remain process-local. Historical request trends are shown only when backed by persisted API records; no fabricated business KPIs are displayed. This page is read-only.</p>
        </div>
      </section>
    </main>
  );
}
