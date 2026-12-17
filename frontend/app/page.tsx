"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, AlertTriangle, Bot, Clock3, LayoutDashboard, Map,
  Package, Settings, ShieldCheck, Truck, Workflow, Zap, Bell, Menu,
  CheckCircle2
} from "lucide-react";

type Shipment = {
  external_id: string;
  status: string;
  origin: string;
  destination: string;
  carrier: string;
  promised_delivery?: string | null;
  source?: string;
};

type Metric = {
  label: string;
  value: string;
  note: string;
  icon: typeof Package;
};

const emptyMetrics: Metric[] = [
  { label: "Total Shipments", value: "—", note: "Loading database", icon: Package },
  { label: "In Transit", value: "—", note: "Loading database", icon: Truck },
  { label: "Delayed", value: "—", note: "Loading database", icon: AlertTriangle },
  { label: "Delivered", value: "—", note: "Loading database", icon: CheckCircle2 }
];

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function Home() {
  const [metrics, setMetrics] = useState<Metric[]>(emptyMetrics);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [apiStatus, setApiStatus] = useState("connecting");
  const [dataSource, setDataSource] = useState("Checking database");
  const [lastUpdated, setLastUpdated] = useState("");

  useEffect(() => {
    let active = true;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

    async function refreshDashboard() {
      try {
        const [summaryResponse, shipmentsResponse] = await Promise.all([
          fetch(`${apiBase}/api/v1/shipments/summary`, { cache: "no-store" }),
          fetch(`${apiBase}/api/v1/shipments?limit=10`, { cache: "no-store" })
        ]);

        if (!summaryResponse.ok || !shipmentsResponse.ok) {
          throw new Error("Shipment API returned an unsuccessful response");
        }

        const summary = await summaryResponse.json();
        const shipmentPayload = await shipmentsResponse.json();
        if (!active) return;

        const statuses = summary.by_status || {};
        setMetrics([
          { label: "Total Shipments", value: Number(summary.total_shipments || 0).toLocaleString(), note: "Database records", icon: Package },
          { label: "In Transit", value: String(statuses.in_transit || 0), note: "Current status", icon: Truck },
          { label: "Delayed", value: String(statuses.delayed || 0), note: "Requires review", icon: AlertTriangle },
          { label: "Delivered", value: String(statuses.delivered || 0), note: "Completed records", icon: CheckCircle2 }
        ]);
        setShipments(Array.isArray(shipmentPayload.shipments) ? shipmentPayload.shipments : []);
        setDataSource(summary.data_source === "database" ? "Shipment database · CSV-imported records" : "Backend data");
        setLastUpdated(new Date().toLocaleTimeString());
        setApiStatus("connected");
      } catch (error) {
        if (!active) return;
        console.warn("Could not load shipment database data.", error);
        setApiStatus("offline");
        setDataSource("Shipment database unavailable");
      }
    }

    refreshDashboard();
    const timer = setInterval(refreshDashboard, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Zap size={22}/></div>
          <div><strong>OPERATIONAL</strong><span>GENIUS</span></div>
        </div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          <Link href="/" className="nav-item active"><LayoutDashboard size={18}/> Overview</Link>
          <Link href="/ai-operations" className="nav-item"><Activity size={18}/> AI Operations</Link>
          <Link href="/incidents" className="nav-item"><AlertTriangle size={18}/> Incidents</Link>
          <Link href="/agent-studio" className="nav-item"><Workflow size={18}/> Agent Studio</Link>
          <Link href="/approvals" className="nav-item"><ShieldCheck size={18}/> Approvals</Link>
          <Link href="/shipments" className="nav-item"><Map size={18}/> Shipments</Link>
          <Link href="/executions" className="nav-item"><Activity size={18}/> Executions</Link>
        </nav>
        <div className="nav-label second-label">MANAGEMENT</div>
        <nav>
          <Link href="/integrations" className="nav-item"><Package size={18}/> Integrations</Link>
          <Link href="/analytics" className="nav-item"><Activity size={18}/> Analytics</Link>
          <a className="nav-item"><Settings size={18}/> Settings</a>
        </nav>
        <div className="sidebar-bottom">
          <div className="online-dot"/>
          {apiStatus === "connected" ? "Backend connected" : apiStatus === "offline" ? "Backend unavailable" : "Connecting to backend"}
          <span>v0.3.0</span>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><Menu size={18}/> Workspace <span>/</span> Overview</div>
          <div className="top-actions">
            <div className="demo-label">IMPORTED DEMO DATA</div>
            <button className="icon-button" aria-label="Notifications"><Bell size={18}/></button>
            <div className="avatar">MH</div>
          </div>
        </header>

        <div className="content">
          <section className="welcome">
            <div>
              <div className="eyebrow"><span/> ENTERPRISE OPERATIONS CENTER</div>
              <h1>Operations Overview</h1>
              <p>Shipment metrics and records retrieved from the deployed operational database.</p>
            </div>
            <div className="date-box"><Clock3 size={16}/> Updated {lastUpdated || "when connected"}</div>
          </section>

          <section className="ai-banner">
            <div className="ai-symbol"><Bot size={26}/></div>
            <div className="ai-copy">
              <strong>AI Operations Engine</strong>
              <p>LangGraph investigation and human-approved execution are available through the backend APIs.</p>
            </div>
            <div className="engine-status"><span/> API {apiStatus === "connected" ? "CONNECTED" : apiStatus.toUpperCase()}</div>
          </section>

          <section className="metric-grid">
            {metrics.map((item) => {
              const Icon = item.icon;
              return (
                <article className="metric-card" key={item.label}>
                  <div className="metric-top">
                    <span>{item.label}</span>
                    <div className="metric-icon"><Icon size={18}/></div>
                  </div>
                  <div className="metric-value">{item.value}</div>
                  <div className="metric-change"><span>{item.note}</span></div>
                </article>
              );
            })}
          </section>

          <section className="content-grid">
            <article className="panel incidents-panel">
              <div className="panel-heading">
                <div><h2>Shipment Records</h2><p>Latest records from the backend database</p></div>
                <span className="live-tag"><span/> DATABASE</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>SHIPMENT</th><th>ROUTE</th><th>CARRIER</th><th>STATUS</th></tr></thead>
                  <tbody>
                    {shipments.map((shipment) => (
                      <tr key={shipment.external_id}>
                        <td><strong>{shipment.external_id}</strong><small>{shipment.source || "database"}</small></td>
                        <td><strong>{shipment.origin} → {shipment.destination}</strong></td>
                        <td>{shipment.carrier}</td>
                        <td><span className={"severity " + (shipment.status === "delayed" ? "high" : shipment.status === "delivered" ? "low" : "medium")}>{titleCase(shipment.status)}</span></td>
                      </tr>
                    ))}
                    {shipments.length === 0 && (
                      <tr><td colSpan={4}><strong>No shipment records found.</strong><small>Upload a CSV through the backend shipment ingestion endpoint.</small></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="panel activity-panel">
              <div className="panel-heading">
                <div><h2>Shipment Status</h2><p>Counts returned by the database</p></div>
                <span className="live-tag"><span/> SUMMARY</span>
              </div>
              <div className="activity-list">
                {metrics.slice(1).map((item) => {
                  const Icon = item.icon;
                  return (
                    <div className="activity-item" key={item.label}>
                      <div className="activity-icon"><Icon size={16}/></div>
                      <div><strong>{item.label}</strong><p>{item.value} shipment records</p><small>{item.note}</small></div>
                    </div>
                  );
                })}
              </div>
              <div className="recommendation-foot"><CheckCircle2 size={15}/> Read-only dashboard · No action executed</div>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="panel quick-panel">
              <div className="panel-heading"><div><h2>Data Provenance</h2><p>Source and refresh information</p></div></div>
              <div className="health-row"><span>Data source</span><strong>Backend database</strong></div>
              <div className="health-row"><span>Record type</span><strong>CSV imports</strong></div>
              <div className="health-row"><span>Refresh interval</span><strong>30 seconds</strong></div>
              <div className="health-row"><span>Last refreshed</span><strong>{lastUpdated || "Pending"}</strong></div>
            </article>
            <article className="panel next-panel">
              <div className="panel-heading"><div><h2>Operational Safety</h2><p>Execution controls remain enforced</p></div><ShieldCheck size={19}/></div>
              <div className="recommendation">
                <div className="recommendation-icon"><AlertTriangle size={18}/></div>
                <div><strong>Human approval required</strong><p>Agent recommendations do not trigger external actions. Approved actions currently run in simulation mode only.</p></div>
              </div>
              <div className="recommendation-foot"><CheckCircle2 size={15}/> Approval gate active · Simulation only</div>
            </article>
          </section>

          <footer>OPERATIONAL GENIUS <span>·</span> Stage 13.1 <span>·</span> Database-backed operations workspace · Imported demo records</footer>
          <p style={{color:"#718199",fontSize:"10px",marginTop:"8px"}}>{dataSource}</p>
        </div>
      </section>
    </main>
  );
}
