"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import posthog from "posthog-js";
import { Bot, Clock3, FileSearch, RefreshCw, ShieldCheck, Truck, Users, AlertTriangle, Send, Package } from "lucide-react";

type Shipment = { external_id: string; status: string; origin: string; destination: string; carrier: string; promised_delivery?: string | null };
type Evidence = { source?: string; page?: number | null; similarity?: number; text?: string };
type Report = {
  shipment_id: string;
  risk_assessment?: { risk_level?: string; reason?: string };
  policy_research?: { evidence_count?: number; status?: string; evidence?: Evidence[] };
  carrier_strategy?: { assigned_carrier?: string; recommended_actions?: string[] };
  customer_communication?: { communication_priority?: string; draft?: string; sent?: boolean };
  agents_completed?: number;
  approval_required?: boolean;
  execution_performed?: boolean;
  execution_status?: string;
  overall_status?: string;
};

const pretty = (value: string) => (value || "").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export default function AIOperationsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [shipmentId, setShipmentId] = useState("");
  const [concern, setConcern] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approvalCreated, setApprovalCreated] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [updated, setUpdated] = useState("");

  const loadShipments = useCallback(async () => {
    try {
      const response = await fetch("/api/ai-operations", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load shipments.");
      const rows = Array.isArray(data.shipments) ? data.shipments : [];
      setShipments(rows);
      if (!shipmentId && rows.length) setShipmentId(rows[0].external_id);
      setUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load shipment list.");
    }
  }, [shipmentId]);

  useEffect(() => { loadShipments(); }, [loadShipments]);

  async function investigate() {
    if (!shipmentId) return;
    setLoading(true);
    setError("");
    setNotice("");
    setReport(null);
    try {
      const response = await fetch("/api/ai-operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shipment_id: shipmentId, concern })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || data.error || "Investigation failed.");
      setReport(data);
      posthog.capture("ai_investigation_completed", {
        risk_level: data.risk_assessment?.risk_level,
        evidence_count: data.policy_research?.evidence_count ?? 0,
        has_concern: Boolean(concern.trim())
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Investigation failed.");
    } finally {
      setLoading(false);
    }
  }

  async function requestApproval() {
    if (!report || saving || approvalCreated) return;
    const actions = report.carrier_strategy?.recommended_actions || [];
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 25000);
      let response: Response;
      try {
        response = await fetch("/api/ai-operations/approval", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shipment_id: report.shipment_id,
            requested_action: actions.join(" "),
            rationale: `AI-assisted ${report.risk_assessment?.risk_level || "unrated"} risk review. Policy evidence: ${report.policy_research?.evidence_count || 0}. Human review required; no action executed.`
          }),
          signal: controller.signal
        });
      } finally {
        window.clearTimeout(timeout);
      }
      const raw = await response.text();
      let data: Record<string, unknown>;
      try { data = JSON.parse(raw); }
      catch { data = { error: raw || "The server returned an unreadable response." }; }
      if (!response.ok) throw new Error(String(data.detail || data.error || "Could not create approval request."));
      setApprovalCreated(true);
      posthog.capture("approval_request_created", {
        risk_level: report.risk_assessment?.risk_level
      });
      setNotice(`Approval request #${data.approval_id} created as ${data.status}. No action was executed.`);
    } catch (err) {
      const message = err instanceof Error && err.name === "AbortError"
        ? "The request timed out. Its outcome may be uncertain—check Approvals before trying again."
        : err instanceof Error ? err.message : "Could not create approval request.";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  const evidence = report?.policy_research?.evidence || [];
  const actions = report?.carrier_strategy?.recommended_actions || [];
  const risk = report?.risk_assessment?.risk_level || "—";

  return (
    <main className="app-shell ai-operations-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Bot size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item" href="/shipments">Shipments</Link>
          <Link className="nav-item" href="/incidents">Incidents</Link>
          <Link className="nav-item active" href="/ai-operations" aria-current="page">AI Operations</Link>
          <Link className="nav-item" href="/agent-studio">Agent Studio</Link>
          <Link className="nav-item" href="/approvals">Approvals</Link>
          <Link className="nav-item" href="/executions">Executions</Link>
          <Link className="nav-item" href="/integrations">Integrations</Link>
          <Link className="nav-item" href="/analytics">Analytics</Link>
        </nav>
        <div className="sidebar-bottom"><span className="online-dot"/> LangGraph workflow<span>DEMO BUILD</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> AI Operations</div><div className="top-actions"><div className="demo-label">HUMAN CONTROL GATE</div></div></header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> LANGGRAPH MULTI-AGENT SYSTEM</div><h1>AI Operations</h1><p>Investigate shipment risk, retrieve policy evidence and prepare recommendations for human review.</p></div>
            <div className="date-box"><Clock3 size={16}/> Shipments updated {updated || "Loading"}</div>
          </section>
          <section className="ai-banner">
            <div className="ai-symbol"><Users size={25}/></div>
            <div className="ai-copy"><strong>Five-agent sequential workflow</strong><p>Risk · Policy Research · Carrier Strategy · Customer Communication · Supervisor</p></div>
            <div className="engine-status"><span/> BACKEND WORKFLOW</div>
          </section>
          <article className="panel">
            <div className="panel-heading"><div><h2>Start Investigation</h2><p>Select a database shipment and optionally describe the concern.</p></div><button className="text-button" onClick={loadShipments}><RefreshCw size={14}/> Refresh</button></div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:14}}>
              <label style={{display:"grid",gap:7,color:"#aab8cb",fontSize:11}}>SHIPMENT
                <select value={shipmentId} onChange={e=>setShipmentId(e.target.value)} style={{background:"#131e30",color:"#edf3fc",border:"1px solid #30415a",padding:11,borderRadius:6}}>
                  {shipments.map(row=><option key={row.external_id} value={row.external_id}>{row.external_id} · {row.origin} → {row.destination} · {pretty(row.status)}</option>)}
                </select>
              </label>
              <label style={{display:"grid",gap:7,color:"#aab8cb",fontSize:11}}>OPERATIONAL CONCERN
                <input value={concern} onChange={e=>setConcern(e.target.value)} maxLength={1000} placeholder="e.g. Customer reports urgent delivery delay" style={{background:"#131e30",color:"#edf3fc",border:"1px solid #30415a",padding:11,borderRadius:6}}/>
              </label>
            </div>
            <div style={{display:"flex",gap:12,alignItems:"center",marginTop:16,flexWrap:"wrap"}}><button className="text-button" disabled={!shipmentId || loading} onClick={investigate} style={{background:"#244a78",color:"#fff",padding:"10px 15px",borderRadius:6,opacity:loading ? 0.65 : 1}}>{loading ? "Investigating…" : "Run multi-agent investigation"}</button><span style={{fontSize:10,color:"#8494aa"}}>Read-only analysis · No execution triggered</span></div>
            {error && <p role="alert" style={{color:"#ff9c9c",fontSize:12}}>{error}</p>}
            {notice && <p role="status" style={{color:"#6eddb3",fontSize:12}}>{notice} <Link href="/approvals" style={{color:"#9bbcff"}}>Open approvals</Link></p>}
          </article>

          {report && <>
            <section className="metric-grid" style={{marginTop:17}}>
              <article className="metric-card"><div className="metric-top"><span>Shipment</span><Package size={18}/></div><div className="metric-value" style={{fontSize:21}}>{report.shipment_id}</div><div className="metric-change"><span>Database record</span></div></article>
              <article className="metric-card"><div className="metric-top"><span>Risk Level</span><AlertTriangle size={18}/></div><div className="metric-value">{risk}</div><div className="metric-change"><span>Risk agent assessment</span></div></article>
              <article className="metric-card"><div className="metric-top"><span>Policy Evidence</span><FileSearch size={18}/></div><div className="metric-value">{report.policy_research?.evidence_count ?? 0}</div><div className="metric-change"><span>{pretty(report.policy_research?.status || "not available")}</span></div></article>
              <article className="metric-card"><div className="metric-top"><span>Agents Completed</span><Users size={18}/></div><div className="metric-value">{report.agents_completed ?? 0}/5</div><div className="metric-change"><span>Sequential LangGraph</span></div></article>
            </section>
            <article className="panel" style={{marginTop:17}}>
              <div className="panel-heading"><div><h2>Agent Workflow Results</h2><p>Outputs returned by the deployed multi-agent backend.</p></div><span className="live-tag"><span/> INVESTIGATION COMPLETE</span></div>
              <div className="activity-list">
                <div className="activity-item"><div className="activity-icon"><AlertTriangle size={16}/></div><div><strong>1 · Shipment Risk Agent</strong><p>{risk} risk — {report.risk_assessment?.reason || "Assessment completed."}</p></div></div>
                <div className="activity-item"><div className="activity-icon"><FileSearch size={16}/></div><div><strong>2 · Policy Research Agent</strong><p>{report.policy_research?.evidence_count || 0} evidence chunks retrieved · {pretty(report.policy_research?.status || "unknown")}</p></div></div>
                <div className="activity-item"><div className="activity-icon"><Truck size={16}/></div><div><strong>3 · Carrier Strategy Agent</strong><p>Assigned carrier: {report.carrier_strategy?.assigned_carrier || "Not available"}</p></div></div>
                <div className="activity-item"><div className="activity-icon"><Send size={16}/></div><div><strong>4 · Customer Communication Agent</strong><p>Draft prepared · Sent: {report.customer_communication?.sent ? "Yes" : "No"}</p></div></div>
                <div className="activity-item"><div className="activity-icon"><ShieldCheck size={16}/></div><div><strong>5 · Supervisor Agent</strong><p>{pretty(report.overall_status || "review required")} · Human approval required</p></div></div>
              </div>
            </article>
            <article className="panel" style={{marginTop:17}}>
              <div className="panel-heading"><div><h2>Policy Evidence (BM25 RAG)</h2><p>Retrieved document excerpts; lexical retrieval, not semantic embeddings.</p></div></div>
              {evidence.length ? evidence.map((item,index)=><div key={index} style={{padding:"12px 0",borderTop:"1px solid #202c3e"}}><strong style={{fontSize:11,color:"#dce5f1"}}>{item.source || "Knowledge document"}{item.page ? ` · Page ${item.page}` : ""}</strong><p style={{fontSize:11,color:"#9aabc1",lineHeight:1.6,whiteSpace:"pre-wrap"}}>{item.text}</p></div>) : <p style={{fontSize:11,color:"#d7ae75"}}>No policy evidence was retrieved. Treat recommendations as insufficiently grounded and request policy review.</p>}
            </article>
            <article className="panel" style={{marginTop:17}}>
              <div className="panel-heading"><div><h2>Carrier Strategy</h2><p>Recommendations only; no carrier is contacted.</p></div></div>
              <ul style={{color:"#b1bfd2",fontSize:12,lineHeight:1.9}}>{actions.map((action,index)=><li key={index}>{action}</li>)}</ul>
            </article>
            <article className="panel" style={{marginTop:17}}>
              <div className="panel-heading"><div><h2>Customer Communication Draft</h2><p>Prepared for review; not sent.</p></div></div>
              <pre style={{whiteSpace:"pre-wrap",fontFamily:"inherit",fontSize:11,lineHeight:1.7,color:"#b8c6d8",background:"#0b1422",padding:14,borderRadius:7}}>{report.customer_communication?.draft || "No draft available."}</pre>
              <div className="recommendation-foot"><ShieldCheck size={15}/> Draft only · No customer communication sent</div>
            </article>
            <article className="panel" style={{marginTop:17}}>
              <div className="panel-heading"><div><h2>Human Approval Handoff</h2><p>Create a pending approval request from these recommendations.</p></div></div>
              <div className="recommendation"><div className="recommendation-icon"><ShieldCheck size={18}/></div><div><strong>Human decision required</strong><p>Submitting creates an approval record only. It does not approve the request or execute any action.</p></div></div>
              <button className="text-button" disabled={saving || approvalCreated || !actions.length} onClick={requestApproval} style={{marginTop:14,background:"#244a78",color:"#fff",padding:"10px 15px",borderRadius:6,opacity:saving || approvalCreated ? 0.65 : 1}}>{saving ? "Creating request…" : approvalCreated ? "Approval request created" : "Create human approval request"}</button>
            </article>
          </>}
          <footer>OPERATIONAL GENIUS · DEMO ENVIRONMENT · LangGraph multi-agent operations · Human approval required · Simulation only</footer>
        </div>
      </section>
    </main>
  );
}
