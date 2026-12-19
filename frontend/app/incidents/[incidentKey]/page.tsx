"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, Activity, ArrowLeft, Clock3, LayoutDashboard, Package, ShieldCheck, Truck } from "lucide-react";

type Incident = {
  incident_key: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  shipment_id?: string | null;
  source: string;
  created_by: string;
  created_at: string;
  updated_at?: string | null;
};

type HistoryEvent = {
  id: number;
  event_type: string;
  actor_id: string;
  details: Record<string, unknown>;
  created_at: string | null;
};

type LinkedShipment = {
  external_id: string;
  status: string;
  origin: string;
  destination: string;
  carrier: string;
  promised_delivery?: string | null;
  actual_delivery?: string | null;
  source: string;
};

type RelatedApproval = {
  approval_id: number;
  status: string;
  requested_action: string;
  rationale?: string | null;
  reviewer_id?: string | null;
  reviewer_comment?: string | null;
  created_at: string | null;
};

type RelatedExecution = {
  execution_id: number;
  approval_id: number;
  action_type: string;
  status: string;
  attempt_count: number;
  mode: string;
  result?: string | null;
  created_at: string | null;
};

type HistoryResponse = {
  incident: Incident;
  history: HistoryEvent[];
  total_events: number;
  linked_shipment?: LinkedShipment | null;
  risk_context?: { level: string; basis: string; finding: string } | null;
  related_approvals?: RelatedApproval[];
  related_executions?: RelatedExecution[];
  data_source: string;
};

const titleCase = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export default function IncidentDetailPage() {
  const params = useParams<{ incidentKey: string }>();
  const incidentKey = decodeURIComponent(params.incidentKey || "");
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 16000);
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/incidents/${encodeURIComponent(incidentKey)}/history`, {
          cache: "no-store",
          signal: controller.signal
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || `Could not load incident history (HTTP ${response.status}).`);
        setData(payload);
      } catch (err) {
        setError(err instanceof Error && err.name === "AbortError" ? "Incident history request timed out. Refresh the page." : err instanceof Error ? err.message : "Could not load incident history.");
      } finally {
        clearTimeout(timeout);
        setLoading(false);
      }
    }
    if (incidentKey) void load();
    return () => { controller.abort(); clearTimeout(timeout); };
  }, [incidentKey]);

  const incident = data?.incident;

  return (
    <main className="app-shell incident-detail-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><AlertTriangle size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item" href="/shipments">Shipments</Link>
          <Link className="nav-item active" href="/incidents" aria-current="page">Incidents</Link>
          <Link className="nav-item" href="/ai-operations">AI Operations</Link>
          <Link className="nav-item" href="/agent-studio">Agent Studio</Link>
          <Link className="nav-item" href="/approvals">Approvals</Link>
          <Link className="nav-item" href="/executions">Executions</Link>
          <Link className="nav-item" href="/integrations">Integrations</Link>
          <Link className="nav-item" href="/analytics">Analytics</Link>
        </nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Backend connected<span>v0.3.0</span></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span><Link href="/incidents" style={{color:"inherit",textDecoration:"none"}}>Incidents</Link><span>/</span>{incidentKey}</div><div className="top-actions"><div className="demo-label">AUDIT HISTORY</div></div></header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> INCIDENT RECORD</div><h1>Incident detail</h1><p>Review the incident record and its persisted audit timeline.</p></div>
            <Link className="text-button" href="/incidents"><ArrowLeft size={15} style={{verticalAlign:"middle",marginRight:5}}/> Back to incidents</Link>
          </section>
          {loading && <article className="panel"><p>Loading incident history…</p></article>}
          {error && <article className="panel"><p className="incident-feedback error" role="alert">{error}</p><button className="text-button" onClick={()=>window.location.reload()}>Retry</button></article>}
          {incident && (
            <>
              <section className="metric-grid">
                <article className="metric-card"><div className="metric-top"><span>Current Status</span><div className="metric-icon"><Activity size={18}/></div></div><div className="metric-value" style={{fontSize:24}}>{titleCase(incident.status)}</div><div className="metric-change"><span>Persisted database status</span></div></article>
                <article className="metric-card"><div className="metric-top"><span>Severity</span><div className="metric-icon"><AlertTriangle size={18}/></div></div><div className="metric-value" style={{fontSize:24}}>{titleCase(incident.severity)}</div><div className="metric-change"><span>Incident priority</span></div></article>
                <article className="metric-card"><div className="metric-top"><span>Audit Events</span><div className="metric-icon"><ShieldCheck size={18}/></div></div><div className="metric-value">{data?.total_events ?? 0}</div><div className="metric-change"><span>Recorded for this incident</span></div></article>
                <article className="metric-card"><div className="metric-top"><span>Related Shipment</span><div className="metric-icon"><Truck size={18}/></div></div><div className="metric-value" style={{fontSize:22}}>{incident.shipment_id || "—"}</div><div className="metric-change"><span>Linked operational record</span></div></article>
              </section>
              <article className="panel">
                <div className="panel-heading"><div><h2>{incident.title}</h2><p>{incident.incident_key} · Created by {incident.created_by} · Source: {incident.source}</p></div></div>
                <p style={{color:"var(--muted)",lineHeight:1.7}}>{incident.description || "No incident description provided."}</p>
                <div className="incident-detail-meta"><span>Created: {new Date(incident.created_at).toLocaleString()}</span><span>Last updated: {incident.updated_at ? new Date(incident.updated_at).toLocaleString() : "Not available"}</span></div>
              </article>
              <article className="panel">
                <div className="panel-heading"><div><h2><Truck size={17} style={{verticalAlign:"middle",marginRight:7}}/>Connected operational intelligence</h2><p>Related shipment, reviewer approvals and simulated execution records.</p></div></div>
                {data?.linked_shipment ? (
                  <>
                    <div className="incident-detail-meta">
                      <span><strong>Shipment:</strong> <Link href={`/shipments/${encodeURIComponent(data.linked_shipment.external_id)}`}>{data.linked_shipment.external_id}</Link></span>
                      <span><strong>Status:</strong> {titleCase(data.linked_shipment.status)}</span>
                      <span><strong>Carrier:</strong> {data.linked_shipment.carrier}</span>
                    </div>
                    <p style={{color:"var(--muted)",lineHeight:1.6}}>Route: {data.linked_shipment.origin} → {data.linked_shipment.destination}</p>
                    <div className="incident-detail-meta">
                      <span>Promised: {data.linked_shipment.promised_delivery || "—"}</span>
                      <span>Actual: {data.linked_shipment.actual_delivery || "—"}</span>
                      <span>Source: {data.linked_shipment.source}</span>
                    </div>
                    {data.risk_context && <p style={{marginTop:14,lineHeight:1.6}}><strong>Shipment screening: {data.risk_context.level}</strong><br/><span style={{color:"var(--muted)"}}>{data.risk_context.finding}. {data.risk_context.basis}</span></p>}
                  </>
                ) : <p style={{color:"var(--muted)"}}>No shipment is linked to this incident.</p>}
                <div className="incident-detail-meta" style={{marginTop:16}}><strong>Related approvals ({data?.related_approvals?.length ?? 0})</strong></div>
                {(data?.related_approvals || []).map(item => (
                  <div key={item.approval_id} style={{padding:"12px 0",borderTop:"1px solid var(--border)"}}>
                    <strong>Approval #{item.approval_id} · {titleCase(item.status)}</strong>
                    <p style={{margin:"5px 0",color:"var(--muted)"}}>{item.requested_action}</p>
                    {item.reviewer_comment && <small>Reviewer comment: {item.reviewer_comment}</small>}
                  </div>
                ))}
                {(data?.related_approvals || []).length === 0 && <p style={{color:"var(--muted)"}}>No approval records for the linked shipment.</p>}
                <div className="incident-detail-meta" style={{marginTop:16}}><strong>Related executions ({data?.related_executions?.length ?? 0})</strong></div>
                {(data?.related_executions || []).map(item => (
                  <div key={item.execution_id} style={{padding:"12px 0",borderTop:"1px solid var(--border)"}}>
                    <strong>Execution #{item.execution_id} · {titleCase(item.status)}</strong>
                    <p style={{margin:"5px 0",color:"var(--muted)"}}>{titleCase(item.action_type)} · Approval #{item.approval_id} · {item.mode} · Attempts: {item.attempt_count}</p>
                  </div>
                ))}
                {(data?.related_executions || []).length === 0 && <p style={{color:"var(--muted)"}}>No execution records for the linked shipment.</p>}
                <div className="recommendation-foot"><ShieldCheck size={15}/> Read-only cross-system view · Risk screening is deterministic, not predictive · Executions are simulation records</div>
              </article>
              <article className="panel">
                <div className="panel-heading"><div><h2><Clock3 size={17} style={{verticalAlign:"middle",marginRight:7}}/>Audit timeline</h2><p>Chronological database events for {incident.incident_key}.</p></div></div>
                <div className="incident-timeline">
                  {(data?.history || []).map(event => (
                    <div className="incident-timeline-event" key={event.id}>
                      <div className="incident-timeline-dot"/>
                      <div className="incident-timeline-body">
                        <strong>{titleCase(event.event_type)}</strong>
                        <small>{event.created_at ? new Date(event.created_at).toLocaleString() : "Timestamp unavailable"} · Actor: {event.actor_id}</small>
                        {event.details && Object.keys(event.details).length > 0 && <pre>{JSON.stringify(event.details, null, 2)}</pre>}
                      </div>
                    </div>
                  ))}
                  {!loading && (data?.history.length || 0) === 0 && <p>No audit events are currently recorded for this incident.</p>}
                </div>
                <div className="recommendation-foot"><ShieldCheck size={15}/> Read-only audit view · No operational action can be triggered here</div>
              </article>
            </>
          )}
          <footer>OPERATIONAL GENIUS · Stage 12.8.4 · Incident intelligence and audit history</footer>
        </div>
      </section>
    </main>
  );
}
