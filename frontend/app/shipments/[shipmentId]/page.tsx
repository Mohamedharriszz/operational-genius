"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Activity, Clock3, FileClock, Package, RefreshCw, ShieldCheck, Truck } from "lucide-react";

type Detail = {
  reviewer: string;
  shipment: {
    id: number; external_id: string; status: string; origin: string; destination: string;
    carrier: string; promised_delivery: string; actual_delivery: string; source: string; created_at: string | null;
  };
  risk_context: { level: string; basis: string; findings: string[] };
  approvals: Array<{ approval_id: number; status: string; requested_action: string; rationale: string; requested_by: string; reviewer_id: string | null; reviewer_comment: string | null; created_at: string | null; reviewed_at: string | null }>;
  executions: Array<{ execution_id: number; approval_id: number; action_type: string; status: string; attempt_count: number; result: { message?: string } | null; error_message: string | null; mode: string; created_at: string | null }>;
  audit_events: Array<{ id: number; event_type: string; entity_type: string; entity_id: string; actor_id: string; details: string; created_at: string | null }>;
  execution_performed: boolean;
  data_notice: string;
};

const pretty = (v: string) => v.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
const stamp = (v: string | null) => v ? new Date(v).toLocaleString() : "—";

export default function ShipmentDetailPage() {
  const params = useParams<{ shipmentId: string }>();
  const shipmentId = params.shipmentId;
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState("");

  const load = useCallback(async () => {
    if (!shipmentId) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/shipments/${encodeURIComponent(shipmentId)}`, {
        cache: "no-store", signal: controller.signal
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || `Could not load shipment detail (HTTP ${response.status}).`);
      setData(body);
      setUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error && err.name === "AbortError" ? "Shipment detail timed out. Try refreshing." : err instanceof Error ? err.message : "Could not load shipment detail.");
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, [shipmentId]);

  useEffect(() => { void load(); }, [load]);

  const s = data?.shipment;
  return (
    <main className="app-shell shipment-detail-page">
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
        <div className="sidebar-bottom"><span className="online-dot"/> Reviewer-authenticated view<span>v0.7.0</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/">Workspace</Link><span>/</span><Link href="/shipments">Shipments</Link><span>/</span>{shipmentId}</div><div className="top-actions"><div className="demo-label">IMPORTED DEMO DATA</div></div></header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> SHIPMENT INTELLIGENCE</div><h1>{s ? s.external_id : shipmentId}</h1><p>Shipment record, deterministic risk screening and governed workflow history.</p></div>
            <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}><div className="date-box"><Clock3 size={16}/> Updated {updated || "Loading"}</div><button className="text-button" onClick={() => void load()} disabled={loading}><RefreshCw size={14} className={loading ? "animate-spin" : ""}/>{loading ? "Refreshing…" : "Refresh"}</button></div>
          </section>
          {error && <article className="panel"><p role="alert" className="app-error">{error}</p><button className="text-button" onClick={() => void load()} disabled={loading}>Try again</button></article>}
          {s && data && <>
            <section className="metric-grid">
              <article className="metric-card"><div className="metric-top"><span>Current Status</span><Package size={18}/></div><div className="metric-value" style={{fontSize:22}}>{pretty(s.status)}</div><div className="metric-change">Database record</div></article>
              <article className="metric-card"><div className="metric-top"><span>Risk Screening</span><Activity size={18}/></div><div className="metric-value" style={{fontSize:22}}>{data.risk_context.level}</div><div className="metric-change">Deterministic status-based</div></article>
              <article className="metric-card"><div className="metric-top"><span>Approval Requests</span><ShieldCheck size={18}/></div><div className="metric-value">{data.approvals.length}</div><div className="metric-change">Human decision records</div></article>
              <article className="metric-card"><div className="metric-top"><span>Executions</span><Truck size={18}/></div><div className="metric-value">{data.executions.length}</div><div className="metric-change">{data.execution_performed ? "Succeeded execution recorded" : "No successful execution recorded"}</div></article>
            </section>
            <article className="panel">
              <div className="panel-heading"><div><h2>Shipment Information</h2><p>Imported record and source provenance</p></div><span className="severity medium">{s.source || "database"}</span></div>
              <div className="table-wrap"><table><tbody>
                <tr><th>Route</th><td>{s.origin} → {s.destination}</td><th>Carrier</th><td>{s.carrier}</td></tr>
                <tr><th>Promised Delivery</th><td>{s.promised_delivery || "—"}</td><th>Actual Delivery</th><td>{s.actual_delivery || "—"}</td></tr>
                <tr><th>Database ID</th><td>{s.id}</td><th>Created</th><td>{stamp(s.created_at)}</td></tr>
              </tbody></table></div>
            </article>
            <article className="panel" style={{marginTop:16}}>
              <div className="panel-heading"><div><h2>Risk Context</h2><p>{data.risk_context.basis}</p></div><span className={"severity "+(data.risk_context.level==="HIGH"?"high":data.risk_context.level==="LOW"?"low":"medium")}>{data.risk_context.level}</span></div>
              {data.risk_context.findings.map((f,i)=><div className="recommendation" key={i}><div className="recommendation-icon"><Activity size={17}/></div><div>{f}</div></div>)}
            </article>
            <article className="panel" style={{marginTop:16}}>
              <div className="panel-heading"><div><h2>Approval History</h2><p>Reviewer decisions and comments</p></div><ShieldCheck size={19}/></div>
              {data.approvals.length ? <div className="table-wrap"><table><thead><tr><th>APPROVAL</th><th>REQUESTED ACTION</th><th>STATUS</th><th>REQUESTED</th><th>REVIEWER / COMMENT</th></tr></thead><tbody>
                {data.approvals.map(a=><tr key={a.approval_id}><td>#{a.approval_id}</td><td>{a.requested_action}<p>{a.rationale}</p></td><td><span className={"severity "+(a.status==="approved"?"low":a.status==="rejected"?"high":"medium")}>{pretty(a.status)}</span></td><td>{stamp(a.created_at)}</td><td>{a.reviewer_id || "Awaiting reviewer"}<p>{a.reviewer_comment || "No reviewer comment yet"}</p></td></tr>)}
              </tbody></table></div> : <p>No approval requests linked to this shipment.</p>}
              <div className="recommendation-foot"><Link href="/approvals">Open Approvals workspace</Link></div>
            </article>
            <article className="panel" style={{marginTop:16}}>
              <div className="panel-heading"><div><h2>Execution History</h2><p>Controlled execution records · simulation mode</p></div><Truck size={19}/></div>
              {data.executions.length ? <div className="table-wrap"><table><thead><tr><th>EXECUTION</th><th>APPROVAL</th><th>ACTION</th><th>STATUS</th><th>ATTEMPTS</th><th>RESULT</th></tr></thead><tbody>
                {data.executions.map(e=><tr key={e.execution_id}><td>#{e.execution_id}</td><td>#{e.approval_id}</td><td>{pretty(e.action_type)}</td><td>{pretty(e.status)}</td><td>{e.attempt_count}</td><td>{e.error_message || e.result?.message || "—"}</td></tr>)}
              </tbody></table></div> : <p>No execution records linked to this shipment.</p>}
              <div className="recommendation-foot"><Link href="/executions">Open Execution Monitoring</Link> · No action can be triggered from this page.</div>
            </article>
            <article className="panel" style={{marginTop:16}}>
              <div className="panel-heading"><div><h2>Audit Timeline</h2><p>Recorded approval and execution events</p></div><FileClock size={19}/></div>
              {data.audit_events.length ? <div className="table-wrap"><table><thead><tr><th>EVENT</th><th>ENTITY</th><th>ACTOR</th><th>DETAILS</th><th>RECORDED</th></tr></thead><tbody>
                {data.audit_events.map(e=><tr key={e.id}><td>{pretty(e.event_type)}</td><td>{e.entity_type} #{e.entity_id}</td><td>{e.actor_id}</td><td>{e.details}</td><td>{stamp(e.created_at)}</td></tr>)}
              </tbody></table></div> : <p>No audit events linked to this shipment.</p>}
            </article>
            <article className="panel" style={{marginTop:16}}><div className="recommendation-foot"><ShieldCheck size={15}/> {data.data_notice} · Reviewer: {data.reviewer} · Human approval required · Simulation only</div></article>
          </>}
          <footer>OPERATIONAL GENIUS · Stage 12.7 · Shipment intelligence · Read-only governance view</footer>
          <p style={{marginTop:8,fontSize:10,color:"#718199"}}><Link href="/shipments">← Back to shipment register</Link></p>
        </div>
      </section>
    </main>
  );
}
