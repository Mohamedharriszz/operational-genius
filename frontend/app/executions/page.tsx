"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Clock3, RefreshCw, ShieldCheck, Package, CheckCircle2, AlertTriangle, RotateCw } from "lucide-react";

type Execution = {
  execution_id: number;
  approval_id: number;
  shipment_id: string | null;
  action_type: string;
  status: string;
  attempt_count: number;
  result: { success?: boolean; mode?: string; action?: string; shipment_id?: string; message?: string } | null;
  mode: string;
  error_message: string | null;
};

const pretty = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export default function ExecutionsPage() {
  const [rows, setRows] = useState<Execution[]>([]);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const response = await fetch("/api/executions", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load execution records.");
      setRows(Array.isArray(data.executions) ? data.executions : []);
      setUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load execution records.");
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  const succeeded = rows.filter(row => row.status === "succeeded").length;
  const failed = rows.filter(row => row.status === "failed").length;
  const running = rows.filter(row => row.status === "running").length;
  const attempts = rows.reduce((sum, row) => sum + row.attempt_count, 0);

  return (
    <main className="app-shell executions-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Activity size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item" href="/shipments">Shipments</Link>
          <Link className="nav-item" href="/incidents">Incidents</Link>
          <Link className="nav-item" href="/ai-operations">AI Operations</Link>
          <Link className="nav-item" href="/agent-studio">Agent Studio</Link>
          <Link className="nav-item" href="/approvals">Approvals</Link>
          <Link className="nav-item active" href="/executions" aria-current="page">Executions</Link>
          <Link className="nav-item" href="/integrations">Integrations</Link>
          <Link className="nav-item" href="/analytics">Analytics</Link>
        </nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Reviewer-authenticated view<span>DEMO BUILD</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> Executions</div><div className="top-actions"><div className="demo-label">SIMULATION MONITOR</div></div></header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> CONTROLLED EXECUTION</div><h1>Execution Monitoring</h1><p>Read-only execution history linked to approved requests and shipment records.</p></div>
            <div className="date-box"><Clock3 size={16}/> Updated {updated || "Loading"}</div>
          </section>
          <section className="metric-grid">
            <article className="metric-card"><div className="metric-top"><span>Total Executions</span><Activity size={18}/></div><div className="metric-value">{rows.length}</div><div className="metric-change"><span>Latest 100 records</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Succeeded</span><CheckCircle2 size={18}/></div><div className="metric-value">{succeeded}</div><div className="metric-change"><span>Simulation completed</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Failed</span><AlertTriangle size={18}/></div><div className="metric-value">{failed}</div><div className="metric-change"><span>Requires review</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Total Attempts</span><RotateCw size={18}/></div><div className="metric-value">{attempts}</div><div className="metric-change"><span>{running} currently running</span></div></article>
          </section>
          <article className="panel">
            <div className="panel-heading"><div><h2>Execution Register</h2><p>{rows.length} records · auto-refreshes every 30 seconds</p></div><button className="text-button" onClick={load}><RefreshCw size={14} style={{verticalAlign:"middle",marginRight:5}}/>Refresh</button></div>
            {error && <p role="alert" className="app-error">{error}</p>}
            <div className="table-wrap"><table>
              <thead><tr><th>EXECUTION</th><th>APPROVAL</th><th>SHIPMENT</th><th>ACTION</th><th>STATUS</th><th>ATTEMPTS</th><th>MODE</th><th>RESULT / ERROR</th></tr></thead>
              <tbody>
                {rows.map(row=><tr key={row.execution_id}>
                  <td><strong>#{row.execution_id}</strong></td>
                  <td><Link href="/approvals" className="app-inline-link">#{row.approval_id}</Link></td>
                  <td>{row.shipment_id || "—"}</td>
                  <td>{pretty(row.action_type)}</td>
                  <td><span className={"severity "+(row.status==="succeeded"?"low":row.status==="failed"?"high":"medium")}>{pretty(row.status)}</span></td>
                  <td>{row.attempt_count}</td>
                  <td>{pretty(row.mode || "simulation")}</td>
                  <td>{row.error_message || row.result?.message || "—"}</td>
                </tr>)}
                {!error && rows.length===0 && <tr><td colSpan={8}>No execution records found.</td></tr>}
              </tbody>
            </table></div>
            <div className="recommendation-foot"><ShieldCheck size={15}/> Read-only monitoring · No execution or retry controls are available here</div>
          </article>
          <article className="panel" style={{marginTop:17}}>
            <div className="panel-heading"><div><h2>Execution Safety</h2><p>Operational safeguards remain enforced</p></div><ShieldCheck size={19}/></div>
            <div className="recommendation"><div className="recommendation-icon"><Package size={18}/></div><div><strong>Human approval required</strong><p>Only an approved request can reach the controlled execution endpoint. Current actions are simulation-only; no carrier or external system is contacted.</p></div></div>
            <div className="recommendation-foot"><CheckCircle2 size={15}/> Approval gate active · Simulation only · Reviewer credentials remain server-side</div>
          </article>
          <footer>OPERATIONAL GENIUS · DEMO ENVIRONMENT · Execution monitoring · Simulation-only records</footer>
        </div>
      </section>
    </main>
  );
}
