"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import posthog from "posthog-js";
import { AlertTriangle, Clock3, LayoutDashboard, Package, RefreshCw, ShieldCheck, Truck, Activity, PlusCircle } from "lucide-react";

type Incident = {
  id: number | string;
  incident_key: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  shipment_id?: string | null;
  source: string;
  created_by: string;
  created_at: string;
};

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const titleCase = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export default function IncidentsPage() {
  const [items, setItems] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updated, setUpdated] = useState("");
  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [description, setDescription] = useState("");
  const [shipmentId, setShipmentId] = useState("");
  const [statusDrafts, setStatusDrafts] = useState<Record<string, string>>({});
  const [statusComments, setStatusComments] = useState<Record<string, string>>({});
  const [updatingKey, setUpdatingKey] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(`${API}/api/v1/incidents`, { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`Incident API returned HTTP ${response.status}`);
      const payload = await response.json();
      setItems(Array.isArray(payload.items) ? payload.items : []);
      setUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error && err.name === "AbortError"
        ? "Incident request timed out. Please refresh."
        : err instanceof Error ? err.message : "Could not load incidents.");
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function updateIncidentStatus(item: Incident) {
    const nextStatus = statusDrafts[item.incident_key] || item.status;
    const comment = (statusComments[item.incident_key] || "").trim();
    if (!comment) {
      setError("Add a short reviewer comment before changing incident status.");
      return;
    }
    setUpdatingKey(item.incident_key);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/incidents/${encodeURIComponent(item.incident_key)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, comment }),
        cache: "no-store"
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || `Status update failed (HTTP ${response.status}).`);
      posthog.capture("incident_status_updated", { from_status: item.status, to_status: nextStatus });
      setMessage(`${item.incident_key} moved to ${titleCase(nextStatus)}. Audit event recorded.`);
      setStatusComments(current => ({ ...current, [item.incident_key]: "" }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update incident status.");
    } finally {
      setUpdatingKey("");
    }
  }

  async function createIncident(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API}/api/v1/incidents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          severity,
          description: description.trim(),
          shipment_id: shipmentId.trim() || null
        })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.detail || `Could not create incident (HTTP ${response.status}).`);
      const createdKey = payload?.incident?.incident_key || payload?.incident?.id || payload?.incident_key || "record";
      posthog.capture("incident_created", { severity, has_shipment: Boolean(shipmentId.trim()) });
      setTitle("");
      setDescription("");
      setShipmentId("");
      setSeverity("medium");
      setMessage(`Incident ${createdKey} created and saved to the database.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incident creation failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app-shell incidents-page">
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
        <header className="topbar">
          <div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> Incidents</div>
          <div className="top-actions"><div className="demo-label">DATABASE INCIDENTS</div></div>
        </header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> INCIDENT MANAGEMENT</div><h1>Incidents</h1><p>Review and record operational incidents stored in the backend database.</p></div>
            <div className="date-box"><Clock3 size={16}/> Updated {updated || "Loading"}</div>
          </section>

          <section className="metric-grid">
            {[
              {label:"Total Incidents",value:items.length,note:"Database records"},
              {label:"High Severity",value:items.filter(x=>x.severity==="high").length,note:"Requires attention"},
              {label:"Open",value:items.filter(x=>["new","open","investigating"].includes(x.status)).length,note:"Unresolved"},
              {label:"Resolved",value:items.filter(x=>x.status==="resolved").length,note:"Completed"}
            ].map(item=><article className="metric-card" key={item.label}><div className="metric-top"><span>{item.label}</span><div className="metric-icon"><AlertTriangle size={18}/></div></div><div className="metric-value">{item.value}</div><div className="metric-change"><span>{item.note}</span></div></article>)}
          </section>

          <article className="panel">
            <div className="panel-heading"><div><h2><PlusCircle size={17} style={{verticalAlign:"middle",marginRight:7}}/>Record an Incident</h2><p>New records are saved to the operational database and audit history.</p></div></div>
            <form className="incident-form" onSubmit={createIncident}>
              <label className="incident-field">Incident title<input required minLength={3} maxLength={250} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Shipment delivery delay" /></label>
              <label className="incident-field">Severity<select value={severity} onChange={e=>setSeverity(e.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
              <label className="incident-field">Related shipment ID <span className="field-hint">(optional)</span><input value={shipmentId} onChange={e=>setShipmentId(e.target.value)} placeholder="e.g. OG-1005" /></label>
              <label className="incident-field incident-description">Description<textarea rows={4} maxLength={5000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe what happened..." /></label>
              <div className="incident-submit"><button className="incident-submit-button" type="submit" disabled={saving || title.trim().length<3}>{saving ? "Saving incident…" : "Create incident"}</button><span>Saved records are added to the database and audit history.</span></div>
            </form>
            {message && <p className="incident-feedback success" role="status">{message}</p>}
            {error && <p className="incident-feedback error" role="alert">{error}</p>}
          </article>

          <article className="panel incident-register-panel">
            <div className="panel-heading"><div><h2>Incident Register</h2><p>{items.length} records returned by the database</p></div><button className="text-button" onClick={load} disabled={loading}><RefreshCw size={14} style={{verticalAlign:"middle",marginRight:5}}/>{loading ? "Loading..." : "Refresh"}</button></div>
            <div className="table-wrap"><table>
              <thead><tr><th>INCIDENT</th><th>TITLE</th><th>SHIPMENT</th><th>SEVERITY</th><th>STATUS</th><th>CREATED</th><th>REVIEW ACTION</th></tr></thead>
              <tbody>
                {items.map(item=><tr key={item.id}><td><Link href={`/incidents/${encodeURIComponent(item.incident_key)}`} className="incident-detail-link">{item.incident_key}</Link><small>{item.source}</small></td><td><strong>{item.title}</strong><small>{item.description || "No description"}</small></td><td>{item.shipment_id || "—"}</td><td><span className={"severity "+(item.severity==="high"?"high":item.severity==="low"?"low":"medium")}>{titleCase(item.severity)}</span></td><td>{titleCase(item.status)}</td><td>{new Date(item.created_at).toLocaleString()}</td><td><div className="incident-status-controls"><select aria-label={`Status for ${item.incident_key}`} value={statusDrafts[item.incident_key] ?? item.status} onChange={e=>setStatusDrafts(current=>({...current,[item.incident_key]:e.target.value}))}><option value="new">New</option><option value="open">Open</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option></select><input aria-label={`Reviewer comment for ${item.incident_key}`} value={statusComments[item.incident_key] ?? ""} onChange={e=>setStatusComments(current=>({...current,[item.incident_key]:e.target.value}))} placeholder="Reason required" maxLength={1000}/><button type="button" className="incident-status-button" disabled={updatingKey===item.incident_key || (statusDrafts[item.incident_key] ?? item.status)===item.status || !(statusComments[item.incident_key] ?? "").trim()} onClick={()=>void updateIncidentStatus(item)}>{updatingKey===item.incident_key ? "Saving…" : "Update"}</button></div></td></tr>)}
                {!loading && items.length===0 && <tr><td colSpan={7}><strong>No incidents recorded yet.</strong><small>Create an incident above to add the first database record.</small></td></tr>}
              </tbody>
            </table></div>
            <div className="recommendation-foot"><ShieldCheck size={15}/> Database-backed incident register · Creation is audited</div>
          </article>
          <footer>OPERATIONAL GENIUS · Stage 12.8 · Database-backed incident management</footer>
        </div>
      </section>
    </main>
  );
}
