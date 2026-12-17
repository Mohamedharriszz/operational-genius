"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, BarChart3, CheckCircle2, Clock3, LayoutDashboard, Map as MapIcon, Package, RefreshCw, ShieldCheck, Truck, Workflow, Zap } from "lucide-react";

type Shipment = { external_id: string; status: string; carrier: string; origin: string; destination: string; source?: string };
type Incident = { incident_key: string; severity: string; status: string; title: string };
type Summary = { total_shipments: number; by_status: Record<string, number>; data_source: string };

const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const panelStyle = { background: "#101827", border: "1px solid #202d40", borderRadius: 10, padding: 18 };
const muted = { color: "#8996aa", fontSize: 12 };

function titleCase(value: string) { return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()); }

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");

  const refresh = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const [summaryRes, shipmentsRes, incidentsRes] = await Promise.all([
        fetch(`${apiBase}/api/v1/shipments/summary`, { cache: "no-store" }),
        fetch(`${apiBase}/api/v1/shipments?limit=500`, { cache: "no-store" }),
        fetch(`${apiBase}/api/v1/incidents`, { cache: "no-store" })
      ]);
      if (!summaryRes.ok || !shipmentsRes.ok || !incidentsRes.ok) {
        throw new Error("One or more analytics data sources returned an unsuccessful response.");
      }
      const [summaryData, shipmentData, incidentData] = await Promise.all([
        summaryRes.json(), shipmentsRes.json(), incidentsRes.json()
      ]);
      setSummary(summaryData);
      setShipments(Array.isArray(shipmentData.shipments) ? shipmentData.shipments : []);
      setIncidents(Array.isArray(incidentData.items) ? incidentData.items : []);
      setUpdated(new Date().toLocaleString());
      setStatus("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load operational data.");
      setStatus("error");
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const analytics = useMemo(() => {
    const total = Number(summary?.total_shipments || 0);
    const statuses = summary?.by_status || {};
    const delayed = Object.entries(statuses).filter(([key]) => ["delayed", "exception", "failed", "lost", "damaged", "cancelled"].includes(key.toLowerCase())).reduce((n, [, value]) => n + Number(value), 0);
    const delivered = Number(statuses.delivered || 0);
    const inTransit = Number(statuses.in_transit || statuses.intransit || 0);
    const openIncidents = incidents.filter((item) => !["resolved", "closed"].includes(String(item.status).toLowerCase())).length;
    const carrierMap = new Map<string, { total: number; delayed: number; delivered: number }>();
    for (const shipment of shipments) {
      const name = shipment.carrier || "Unknown";
      const row = carrierMap.get(name) || { total: 0, delayed: 0, delivered: 0 };
      row.total += 1;
      if (["delayed", "exception", "failed", "lost", "damaged", "cancelled"].includes(String(shipment.status).toLowerCase())) row.delayed += 1;
      if (String(shipment.status).toLowerCase() === "delivered") row.delivered += 1;
      carrierMap.set(name, row);
    }
    const carriers = [...carrierMap.entries()].map(([name, row]) => ({ name, ...row, delayedRate: row.total ? row.delayed / row.total * 100 : 0 })).sort((a, b) => b.total - a.total).slice(0, 8);
    const statusRows = Object.entries(statuses).map(([name, value]) => ({ name: titleCase(name), value: Number(value) })).sort((a, b) => b.value - a.value);
    return { total, delayed, delivered, inTransit, openIncidents, carriers, statusRows };
  }, [summary, shipments, incidents]);

  const maxStatus = Math.max(1, ...analytics.statusRows.map((row) => row.value));
  const maxCarrier = Math.max(1, ...analytics.carriers.map((row) => row.total));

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
          <a className="nav-item"><Workflow size={18}/> Agent Studio</a>
          <Link href="/approvals" className="nav-item"><ShieldCheck size={18}/> Approvals</Link>
          <Link href="/shipments" className="nav-item"><MapIcon size={18}/> Shipments</Link>
        </nav>
        <div className="nav-label second-label">MANAGEMENT</div>
        <nav><Link href="/integrations" className="nav-item"><Package size={18}/> Integrations</Link><Link href="/analytics" className="nav-item active"><BarChart3 size={18}/> Analytics</Link></nav>
        <div className="sidebar-bottom"><div className="online-dot"/>{status === "ready" ? "Analytics connected" : status === "error" ? "Data unavailable" : "Loading analytics"}<span>v0.4.0</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><BarChart3 size={18}/> Workspace <span>/</span> Analytics</div><div className="top-actions"><div className="demo-label">DATABASE-DERIVED METRICS</div></div></header>
        <div className="content">
          <section className="welcome"><div><div className="eyebrow"><span/> OPERATIONAL INTELLIGENCE</div><h1>Analytics & Performance</h1><p>Live aggregates calculated from shipment and incident records in the operational database.</p></div><button onClick={() => void refresh()} disabled={status === "loading"} style={{display:"flex",alignItems:"center",gap:8,border:"1px solid #34445d",borderRadius:8,padding:"10px 13px",background:"#142238",color:"#c8dcf7",cursor:"pointer"}}><RefreshCw size={15}/> {status === "loading" ? "Refreshing…" : "Refresh data"}</button></section>
          {status === "error" && <section style={{...panelStyle,borderColor:"#713542",color:"#ffb5b5",marginBottom:16}}><strong>Analytics could not load</strong><p style={{...muted,color:"#ffb5b5"}}>{error}</p><button onClick={() => void refresh()} style={{background:"#321d25",color:"#ffd2d2",border:"1px solid #713542",borderRadius:7,padding:"8px 12px"}}>Retry</button></section>}
          <section className="metric-grid">
            {[{label:"Total shipments",value:analytics.total,icon:Package,note:"Database records"},{label:"Delayed / exception",value:analytics.delayed,icon:AlertTriangle,note:"Status-based risk cohort"},{label:"Delivered",value:analytics.delivered,icon:CheckCircle2,note:"Marked delivered"},{label:"Open incidents",value:analytics.openIncidents,icon:Activity,note:"Not marked resolved"}].map((item) => { const Icon=item.icon; return <article className="metric-card" key={item.label}><div className="metric-top"><span>{item.label}</span><div className="metric-icon"><Icon size={18}/></div></div><div className="metric-value">{status === "ready" ? item.value.toLocaleString() : "—"}</div><div className="metric-change"><span>{item.note}</span></div></article>; })}
          </section>
          <section className="content-grid" style={{marginTop:18}}>
            <article style={panelStyle}><div className="panel-heading"><div><h2>Shipment status distribution</h2><p>Counts returned by the database summary endpoint</p></div><BarChart3 size={18}/></div>
              {analytics.statusRows.length ? <div style={{display:"grid",gap:16}}>{analytics.statusRows.map((row) => <div key={row.name}><div style={{display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:7}}><span>{row.name}</span><strong>{row.value.toLocaleString()}</strong></div><div style={{height:9,background:"#253147",borderRadius:9,overflow:"hidden"}}><div style={{height:"100%",width:`${row.value/maxStatus*100}%`,background:"#69a7ff",borderRadius:9}}/></div></div>)}</div> : <p style={muted}>No shipment status records available yet.</p>}
            </article>
            <article style={panelStyle}><div className="panel-heading"><div><h2>Carrier workload</h2><p>Top carriers by records in the latest 500 shipments</p></div><Truck size={18}/></div>
              {analytics.carriers.length ? <div style={{display:"grid",gap:14}}>{analytics.carriers.map((row) => <div key={row.name}><div style={{display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:6}}><strong>{row.name}</strong><span>{row.total} shipments</span></div><div style={{height:8,background:"#253147",borderRadius:8,overflow:"hidden"}}><div style={{height:"100%",width:`${row.total/maxCarrier*100}%`,background:"#35d49a",borderRadius:8}}/></div><p style={{...muted,margin:"5px 0 0"}}>{row.delayed} delayed/exception · {row.delivered} delivered · {row.delayedRate.toFixed(1)}% flagged</p></div>)}</div> : <p style={muted}>No carrier records available.</p>}
            </article>
          </section>
          <section className="bottom-grid" style={{marginTop:18}}>
            <article style={panelStyle}><div className="panel-heading"><div><h2>Operational snapshot</h2><p>Current database status counts</p></div><Clock3 size={18}/></div>
              <div className="health-row"><span>In transit</span><strong>{analytics.inTransit.toLocaleString()}</strong></div><div className="health-row"><span>Delivered</span><strong>{analytics.delivered.toLocaleString()}</strong></div><div className="health-row"><span>Delayed / exception</span><strong>{analytics.delayed.toLocaleString()}</strong></div><div className="health-row"><span>Open incidents</span><strong>{analytics.openIncidents.toLocaleString()}</strong></div>
            </article>
            <article style={panelStyle}><div className="panel-heading"><div><h2>Metric definitions & data quality</h2><p>How to interpret this view</p></div><ShieldCheck size={18}/></div>
              <p style={{...muted,lineHeight:1.7}}>All values are calculated from currently stored demo/imported records. Delayed/exception includes delayed, exception, failed, lost, damaged and cancelled statuses. Carrier comparisons use at most 500 recent shipment records. This dataset does not currently provide a trustworthy historical event series, promised-vs-actual delivery SLA calculation, or revenue data; those metrics are intentionally not fabricated.</p>
              <div className="recommendation-foot"><CheckCircle2 size={15}/> Read-only analytics · No operational action executed</div>
            </article>
          </section>
          <footer>OPERATIONAL GENIUS <span>·</span> Stage 14.1 <span>·</span> Database-derived analytics · Last refreshed {updated || "not yet"}</footer>
          <p style={{color:"#718199",fontSize:10,marginTop:8}}>Source: {summary?.data_source || "Awaiting backend"} · Refresh is manual · Incidents and shipments fetched independently.</p>
        </div>
      </section>
    </main>
  );
}
