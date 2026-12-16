"use client";

import { useEffect, useState } from "react";

import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight,
  Bot, CheckCircle2, Clock3, LayoutDashboard, Map,
  Package, Settings, ShieldCheck, Truck, Workflow,
  Zap, Search, Bell, Menu
} from "lucide-react";

const fallbackMetrics = [
  { label: "Active Shipments", value: "1,284", change: "+8.2%", up: true, icon: Package },
  { label: "On-Time Delivery", value: "94.8%", change: "+2.4%", up: true, icon: Truck },
  { label: "Open Incidents", value: "23", change: "-12.5%", up: false, icon: AlertTriangle },
  { label: "AI Resolutions", value: "187", change: "+18.6%", up: true, icon: Bot }
];

const fallbackIncidents = [
  { id: "INC-1042", title: "Shipment delay — Chennai to Bengaluru", severity: "High", status: "Investigating", time: "12 min ago" },
  { id: "INC-1041", title: "Warehouse inventory discrepancy", severity: "Medium", status: "Awaiting approval", time: "28 min ago" },
  { id: "INC-1040", title: "Carrier delivery status missing", severity: "Low", status: "Resolved", time: "46 min ago" },
  { id: "INC-1039", title: "Route disruption — Mumbai region", severity: "High", status: "Investigating", time: "1 hr ago" }
];

const activities = [
  { title: "AI investigation started", detail: "INC-1042 · Shipment delay", time: "2 min ago" },
  { title: "Approval requested", detail: "INC-1041 · Inventory adjustment", time: "15 min ago" },
  { title: "Incident resolved", detail: "INC-1040 · Carrier status", time: "32 min ago" }
];

export default function Home() {

  const [metrics, setMetrics] = useState(fallbackMetrics);
  const [incidents, setIncidents] = useState(fallbackIncidents);
  const [apiStatus, setApiStatus] = useState("connecting");

  useEffect(() => {
    let active = true;

    const apiBase = (
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
    ).replace(/\/+$/, "");

    async function refreshDashboard() {
      try {
        const [overviewResponse, incidentsResponse] = await Promise.all([
          fetch(`${apiBase}/api/v1/overview`, { cache: "no-store" }),
          fetch(`${apiBase}/api/v1/incidents`, { cache: "no-store" })
        ]);

        if (!overviewResponse.ok || !incidentsResponse.ok) {
          throw new Error("Backend API returned an unsuccessful response");
        }

        const overview = await overviewResponse.json();
        const incidentPayload = await incidentsResponse.json();

        if (!active) return;

        const data = overview.metrics || overview;

        setMetrics([
          {
            label: "Active Shipments",
            value: Number(data.active_shipments ?? 1284).toLocaleString(),
            change: "+8.2%", up: true,
            icon: Package
          },
          {
            label: "On-Time Delivery",
            value: `${data.on_time_delivery_pct ?? 94.8}%`,
            change: "+2.4%", up: true,
            icon: Truck
          },
          {
            label: "Open Incidents",
            value: String(data.open_incidents ?? 23),
            change: "-12.5%", up: false,
            icon: AlertTriangle
          },
          {
            label: "AI Resolutions",
            value: String(data.ai_resolutions ?? 187),
            change: "+18.6%", up: true,
            icon: Bot
          }
        ]);

        const incidentList = Array.isArray(incidentPayload)
          ? incidentPayload
          : (incidentPayload.incidents || incidentPayload.items || []);

        if (Array.isArray(incidentList)) {
          setIncidents(incidentList.map((item, index) => ({
            id: item.id || item.incident_id || `INC-${index + 1}`,
            title: item.title || item.description || item.name || "Operational incident",
            severity: String(item.severity || "Medium")
              .toLowerCase().replace(/^./, c => c.toUpperCase()),
            status: String(item.status || "Open")
              .replace(/_/g, " ")
              .replace(/^./, c => c.toUpperCase()),
            time: item.time || item.created_at || "Recently updated"
          })));
        }

        setApiStatus("connected");
      } catch (error) {
        if (!active) return;
        console.warn("Operational Genius API unavailable; using demo fallback.", error);
        setMetrics(fallbackMetrics);
        setIncidents(fallbackIncidents);
        setApiStatus("offline");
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

        <div className="workspace">
          <span className="workspace-dot"/>
          DEMO LOGISTICS CO.
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav>
          <a className="nav-item active"><LayoutDashboard size={18}/> Overview</a>
          <a className="nav-item"><Activity size={18}/> AI Operations</a>
          <a className="nav-item"><AlertTriangle size={18}/> Incidents <span className="nav-count">23</span></a>
          <a className="nav-item"><Workflow size={18}/> Agent Studio</a>
          <a className="nav-item"><ShieldCheck size={18}/> Approvals</a>
          <a className="nav-item"><Map size={18}/> Shipments</a>
        </nav>

        <div className="nav-label second-label">MANAGEMENT</div>
        <nav>
          <a className="nav-item"><Package size={18}/> Integrations</a>
          <a className="nav-item"><Activity size={18}/> Analytics</a>
          <a className="nav-item"><Settings size={18}/> Settings</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="online-dot"/>
          {apiStatus === 'connected' ? 'Backend connected' : apiStatus === 'offline' ? 'Backend unavailable — demo fallback' : 'Connecting to backend'}
          <span>v0.1.0</span>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><Menu size={18}/> Workspace <span>/</span> Overview</div>
          <div className="top-actions">
            <div className="demo-label">SIMULATED DATA</div>
            <button className="icon-button" aria-label="Notifications"><Bell size={18}/></button>
            <div className="avatar">MH</div>
          </div>
        </header>

        <div className="content">
          <section className="welcome">
            <div>
              <div className="eyebrow"><span/> ENTERPRISE OPERATIONS CENTER</div>
              <h1>Operations Overview</h1>
              <p>Monitor your logistics operations and let AI handle the complexity.</p>
            </div>
            <div className="date-box"><Clock3 size={16}/> Demo environment · India</div>
          </section>

          <section className="ai-banner">
            <div className="ai-symbol"><Bot size={26}/></div>
            <div className="ai-copy">
              <strong>AI Operations Engine</strong>
              <p>Your operations intelligence system is ready. Monitoring demo events and incidents.</p>
            </div>
            <div className="engine-status"><span/> SYSTEM READY</div>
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
                  <div className={"metric-change " + (item.up ? "positive" : "negative")}>
                    {item.up ? <ArrowUpRight size={15}/> : <ArrowDownRight size={15}/>}
                    {item.change} <span>vs previous period</span>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="content-grid">
            <article className="panel incidents-panel">
              <div className="panel-heading">
                <div><h2>Recent Incidents</h2><p>Operational exceptions requiring attention</p></div>
                <button className="text-button">View all →</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>INCIDENT</th><th>SEVERITY</th><th>STATUS</th><th>UPDATED</th></tr></thead>
                  <tbody>
                    {incidents.map((incident) => (
                      <tr key={incident.id}>
                        <td><strong>{incident.title}</strong><small>{incident.id}</small></td>
                        <td><span className={"severity " + incident.severity.toLowerCase()}>{incident.severity}</span></td>
                        <td><span className="status-text">{incident.status}</span></td>
                        <td className="time-cell">{incident.time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="panel activity-panel">
              <div className="panel-heading">
                <div><h2>AI Activity</h2><p>Latest system events</p></div>
                <span className="live-tag"><span/> LIVE DEMO</span>
              </div>
              <div className="activity-list">
                {activities.map((item) => (
                  <div className="activity-item" key={item.title}>
                    <div className="activity-icon"><Bot size={16}/></div>
                    <div><strong>{item.title}</strong><p>{item.detail}</p><small>{item.time}</small></div>
                  </div>
                ))}
              </div>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="panel quick-panel">
              <div className="panel-heading"><div><h2>Operational Health</h2><p>Illustrative demo indicators</p></div></div>
              <div className="health-row"><span>Shipment processing</span><strong>98.2%</strong></div>
              <div className="progress"><span style={{width:"98.2%"}}/></div>
              <div className="health-row"><span>Integration availability</span><strong>96.4%</strong></div>
              <div className="progress"><span style={{width:"96.4%"}}/></div>
              <div className="health-row"><span>Agent task completion</span><strong>91.7%</strong></div>
              <div className="progress"><span style={{width:"91.7%"}}/></div>
            </article>
            <article className="panel next-panel">
              <div className="panel-heading"><div><h2>AI Recommendation</h2><p>Example operational insight</p></div><Zap size={19}/></div>
              <div className="recommendation">
                <div className="recommendation-icon"><AlertTriangle size={18}/></div>
                <div><strong>Review Chennai–Bengaluru shipments</strong><p>Two simulated shipments are approaching their estimated delivery windows. Review route and weather conditions before escalating.</p></div>
              </div>
              <div className="recommendation-foot"><CheckCircle2 size={15}/> Recommendation only · No action executed</div>
            </article>
          </section>

          <footer>OPERATIONAL GENIUS <span>·</span> Stage 1 foundation <span>·</span> Demo data only</footer>
        </div>
      </section>
    </main>
  );
}
