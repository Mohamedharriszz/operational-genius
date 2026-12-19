"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clock3, Map, Package, RefreshCw, Truck, AlertTriangle, CheckCircle2 } from "lucide-react";

type Shipment = {
  id: number;
  external_id: string;
  status: string;
  origin: string;
  destination: string;
  carrier: string;
  promised_delivery?: string | null;
  actual_delivery?: string | null;
  source?: string;
};

type Summary = {
  total_shipments: number;
  by_status: Record<string, number>;
  data_source: string;
};

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const titleCase = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export default function ShipmentsPage() {
  const [rows, setRows] = useState<Shipment[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      setError("");
      const [listRes, summaryRes] = await Promise.all([
        fetch(`${API}/api/v1/shipments?limit=100`, { cache: "no-store", signal: controller.signal }),
        fetch(`${API}/api/v1/shipments/summary`, { cache: "no-store", signal: controller.signal })
      ]);
      if (!listRes.ok || !summaryRes.ok) throw new Error("Shipment service returned an unsuccessful response.");
      const [list, stats] = await Promise.all([listRes.json(), summaryRes.json()]);
      setRows(Array.isArray(list.shipments) ? list.shipments : []);
      setSummary(stats);
      setUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error && err.name === "AbortError"
        ? "Shipment refresh timed out. Please try again."
        : "Could not load shipment records. Check the backend connection and try again.");
    } finally {
      clearTimeout(timeout);
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 30000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <main className="app-shell shipments-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Package size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item active" href="/shipments" aria-current="page">Shipments</Link>
          <Link className="nav-item" href="/incidents">Incidents</Link>
          <Link className="nav-item" href="/ai-operations">AI Operations</Link>
          <Link className="nav-item" href="/agent-studio">Agent Studio</Link>
          <Link className="nav-item" href="/approvals">Approvals</Link>
          <Link className="nav-item" href="/executions">Executions</Link>
          <Link className="nav-item" href="/integrations">Integrations</Link>
          <Link className="nav-item" href="/analytics">Analytics</Link>
        </nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Database-backed view<span>DEMO BUILD</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> Shipments</div>
          <div className="top-actions"><div className="demo-label">IMPORTED DEMO DATA</div></div>
        </header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> DATABASE OPERATIONS</div><h1>Shipments</h1><p>Shipment records retrieved directly from the deployed operational database.</p></div>
            <div className="date-box"><Clock3 size={16}/> Updated {updated || "Loading"}</div>
          </section>
          <section className="metric-grid">
            {[
              {label:"Total Shipments",value:summary?.total_shipments ?? "—",icon:Package},
              {label:"In Transit",value:summary?.by_status?.in_transit ?? 0,icon:Truck},
              {label:"Delayed",value:summary?.by_status?.delayed ?? 0,icon:AlertTriangle},
              {label:"Delivered",value:summary?.by_status?.delivered ?? 0,icon:CheckCircle2}
            ].map(item => { const Icon=item.icon; return <article className="metric-card" key={item.label}><div className="metric-top"><span>{item.label}</span><div className="metric-icon"><Icon size={18}/></div></div><div className="metric-value">{item.value}</div><div className="metric-change"><span>Database records</span></div></article>; })}
          </section>
          <article className="panel">
            <div className="panel-heading"><div><h2>Shipment Register</h2><p>{rows.length} records returned by the backend · auto-refreshes every 30 seconds</p></div><button className="text-button" onClick={load} disabled={loading} aria-busy={loading}><RefreshCw size={14} style={{verticalAlign:"middle",marginRight:5}} className={loading ? "animate-spin" : ""}/>{loading ? "Refreshing..." : "Refresh"}</button></div>
            {error && <p role="alert" className="app-error">{error}</p>}
            <div className="table-wrap"><table>
              <thead><tr><th>SHIPMENT ID</th><th>ORIGIN</th><th>DESTINATION</th><th>CARRIER</th><th>STATUS</th><th>PROMISED DELIVERY</th><th>SOURCE</th></tr></thead>
              <tbody>
                {rows.map(row=><tr key={row.id}><td><Link href={`/shipments/${encodeURIComponent(row.external_id)}`} className="app-inline-link">{row.external_id}</Link></td><td>{row.origin}</td><td>{row.destination}</td><td>{row.carrier}</td><td><span className={"severity "+(row.status==="delayed"?"high":row.status==="delivered"?"low":"medium")}>{titleCase(row.status)}</span></td><td>{row.promised_delivery || "—"}</td><td>{row.source || "database"}</td></tr>)}
                {!error && rows.length===0 && <tr><td colSpan={7}>No shipment records found.</td></tr>}
              </tbody>
            </table></div>
            <div className="recommendation-foot"><Map size={15}/> Read-only shipment register · No operational action executed</div>
          </article>
          <footer>OPERATIONAL GENIUS · DEMO ENVIRONMENT · Shipment intelligence · Simulated records</footer>
          <p style={{color:"#718199",fontSize:"10px",marginTop:"8px"}}>Data source: {summary?.data_source || "Checking backend"}</p>
        </div>
      </section>
    </main>
  );
}
