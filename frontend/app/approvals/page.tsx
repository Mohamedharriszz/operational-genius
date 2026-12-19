"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import posthog from "posthog-js";
import { Clock3, ShieldCheck, RefreshCw, FileClock, CheckCircle2, XCircle, Hourglass } from "lucide-react";

type Approval = {
  approval_id: number;
  shipment_id: string;
  requested_action: string;
  rationale: string;
  status: string;
  created_at: string | null;
};

type AuditEvent = {
  id: number;
  event_type: string;
  entity_type: string;
  entity_id: string;
  actor_id: string;
  details: string;
  created_at: string | null;
};

const pretty = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export default function ApprovalsPage() {
  const [status, setStatus] = useState("pending");
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [reviewer, setReviewer] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [updated, setUpdated] = useState("");
  const [loading, setLoading] = useState(false);
  const [comments, setComments] = useState<Record<number, string>>({});
  const [decisionBusy, setDecisionBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/approvals?status=${encodeURIComponent(status)}`, {
        cache: "no-store",
        signal: controller.signal,
        headers: { "Cache-Control": "no-cache" }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Could not load approvals (HTTP ${response.status}).`);
      setApprovals(data.requests?.requests || []);
      setReviewer(data.requests?.reviewer || "");
      setEvents(data.audit?.events || []);
      setUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error && err.name === "AbortError"
        ? "Refresh timed out after 15 seconds. Please try again."
        : err instanceof Error ? err.message : "Could not load approvals.");
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  async function decide(approvalId: number, decision: "approved" | "rejected") {
    const comment = (comments[approvalId] || "").trim();
    if (!comment) {
      setError("A reviewer comment is required before recording a decision.");
      return;
    }
    if (decisionBusy !== null) return;
    setDecisionBusy(approvalId);
    setError("");
    setNotice("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`/api/approvals/${approvalId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, comment }),
        cache: "no-store",
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Decision failed (HTTP ${response.status}).`);
      posthog.capture("approval_decision_recorded", { decision });
      setNotice(`Request #${approvalId} was ${decision}. No action was executed.`);
      setComments(current => ({ ...current, [approvalId]: "" }));
      await load();
    } catch (err) {
      setError(err instanceof Error && err.name === "AbortError"
        ? "Decision request timed out. Refresh the queue before trying again; the server may have recorded it."
        : err instanceof Error ? err.message : "Could not record the decision.");
    } finally {
      clearTimeout(timeout);
      setDecisionBusy(null);
    }
  }

  const pending = approvals.filter(item => item.status === "pending").length;
  const approved = approvals.filter(item => item.status === "approved").length;
  const rejected = approvals.filter(item => item.status === "rejected").length;

  return (
    <main className="app-shell approvals-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><ShieldCheck size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item" href="/shipments">Shipments</Link>
          <Link className="nav-item" href="/incidents">Incidents</Link>
          <Link className="nav-item" href="/ai-operations">AI Operations</Link>
          <Link className="nav-item" href="/agent-studio">Agent Studio</Link>
          <Link className="nav-item active" href="/approvals" aria-current="page">Approvals</Link>
          <Link className="nav-item" href="/executions">Executions</Link>
          <Link className="nav-item" href="/integrations">Integrations</Link>
          <Link className="nav-item" href="/analytics">Analytics</Link>
        </nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Reviewer-authenticated view<span>DEMO BUILD</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> Approvals</div><div className="top-actions"><div className="demo-label">HUMAN CONTROL GATE</div></div></header>
        <div className="content">
          <section className="welcome"><div><div className="eyebrow"><span/> GOVERNANCE & CONTROL</div><h1>Approvals</h1><p>Reviewer-authenticated decisions with mandatory comments and immutable audit history.</p></div><div className="date-box"><Clock3 size={16}/> Updated {updated || "Loading"}</div></section>
          <section className="metric-grid">
            <article className="metric-card"><div className="metric-top"><span>Pending in view</span><Hourglass size={18}/></div><div className="metric-value">{pending}</div><div className="metric-change"><span>Awaiting human decision</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Approved in view</span><CheckCircle2 size={18}/></div><div className="metric-value">{approved}</div><div className="metric-change"><span>Decision recorded</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Rejected in view</span><XCircle size={18}/></div><div className="metric-value">{rejected}</div><div className="metric-change"><span>Decision recorded</span></div></article>
            <article className="metric-card"><div className="metric-top"><span>Audit events</span><FileClock size={18}/></div><div className="metric-value">{events.length}</div><div className="metric-change"><span>Latest 50 events</span></div></article>
          </section>
          <article className="panel">
            <div className="panel-heading"><div><h2>Approval Queue</h2><p>{approvals.length} requests · reviewer {reviewer || "—"}</p></div><div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}><select value={status} onChange={e=>setStatus(e.target.value)} style={{background:"#131e30",color:"#edf3fc",border:"1px solid #30415a",padding:"8px",borderRadius:6}}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All requests</option></select><button className="text-button" onClick={() => void load()} disabled={loading || decisionBusy !== null}><RefreshCw size={14} className={loading ? "animate-spin" : ""}/> {loading ? "Refreshing…" : "Refresh"}</button></div></div>
            {error && <p role="alert" style={{color:"#ff9c9c"}}>{error}</p>}
            {notice && <p role="status" style={{color:"#8ee0ad"}}>{notice}</p>}
            <div className="table-wrap"><table><thead><tr><th>APPROVAL</th><th>SHIPMENT</th><th>REQUESTED ACTION</th><th>RATIONALE</th><th>STATUS</th><th>CREATED</th><th>REVIEWER DECISION</th></tr></thead><tbody>
              {approvals.map(item=><tr key={item.approval_id}><td><strong>#{item.approval_id}</strong></td><td>{item.shipment_id}</td><td>{item.requested_action}</td><td>{item.rationale || "—"}</td><td><span className={"severity "+(item.status==="approved"?"low":item.status==="rejected"?"high":"medium")}>{pretty(item.status)}</span></td><td className="time-cell">{item.created_at ? new Date(item.created_at).toLocaleString() : "—"}</td><td>{item.status === "pending" ? <div style={{minWidth:210,display:"grid",gap:7}}><textarea aria-label={`Reviewer comment for approval ${item.approval_id}`} value={comments[item.approval_id] || ""} onChange={e=>setComments(current=>({...current,[item.approval_id]:e.target.value}))} placeholder="Required reviewer comment…" rows={2} maxLength={2000} style={{width:"100%",background:"#101a2a",color:"#edf3fc",border:"1px solid #30415a",borderRadius:6,padding:8}}/><div style={{display:"flex",gap:6}}><button className="text-button" disabled={decisionBusy!==null || !((comments[item.approval_id]||"").trim())} onClick={()=>void decide(item.approval_id,"approved")}> {decisionBusy===item.approval_id?"Saving…":"Approve"} </button><button className="text-button" disabled={decisionBusy!==null || !((comments[item.approval_id]||"").trim())} onClick={()=>void decide(item.approval_id,"rejected")}>Reject</button></div></div> : <span>Decision locked</span>}</td></tr>)}
              {!error && approvals.length===0 && <tr><td colSpan={7}>No approval requests in this view.</td></tr>}
            </tbody></table></div>
            <div className="recommendation-foot"><ShieldCheck size={15}/> Reviewer decisions require a comment · Approval never triggers execution</div>
          </article>
          <article className="panel" style={{marginTop:17}}>
            <div className="panel-heading"><div><h2>Audit History</h2><p>Recent approval and execution events</p></div><button className="text-button" onClick={() => void load()} disabled={loading}><RefreshCw size={14}/> Refresh history</button></div>
            <div className="table-wrap"><table><thead><tr><th>EVENT</th><th>ENTITY</th><th>ACTOR</th><th>DETAILS</th><th>RECORDED AT</th></tr></thead><tbody>
              {events.map(event=><tr key={event.id}><td><strong>{pretty(event.event_type)}</strong></td><td>{event.entity_type} #{event.entity_id}</td><td>{event.actor_id}</td><td>{event.details}</td><td className="time-cell">{event.created_at ? new Date(event.created_at).toLocaleString() : "—"}</td></tr>)}
              {!error && events.length===0 && <tr><td colSpan={5}>No audit events found.</td></tr>}
            </tbody></table></div>
          </article>
          <footer>OPERATIONAL GENIUS · DEMO ENVIRONMENT · Reviewer decisions · Audit-governed workflow</footer>
          <p style={{color:"#718199",fontSize:10,marginTop:8}}>Reviewer credentials stay server-side. Duplicate or previously decided requests are rejected. Approval records a decision only; execution remains a separate, controlled operation.</p>
        </div>
      </section>
    </main>
  );
}
