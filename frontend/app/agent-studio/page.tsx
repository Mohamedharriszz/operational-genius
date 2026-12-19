"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity, Bot, BookOpen, CheckCircle2, Clock3, FileSearch,
  LayoutDashboard, RefreshCw, ShieldCheck, Upload, Workflow,
  AlertTriangle, Search, Package
} from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

type Shipment = {
  external_id: string;
  status: string;
  origin: string;
  destination: string;
  carrier: string;
};
type KnowledgeStatus = {
  indexed?: boolean;
  document_count?: number;
  chunk_count?: number;
  documents?: string[];
  retrieval_engine?: string;
};
type Evidence = {
  source?: string;
  page?: number;
  similarity?: number;
  text?: string;
};
type Investigation = {
  shipment_id?: string;
  risk_assessment?: { risk_level?: string; reason?: string; shipment_status?: string };
  policy_research?: { evidence_count?: number; status?: string; evidence?: Evidence[] };
  carrier_strategy?: { assigned_carrier?: string; recommended_actions?: string[] };
  customer_communication?: { communication_priority?: string; draft?: string; sent?: boolean };
  agents_completed?: number;
  approval_required?: boolean;
  execution_performed?: boolean;
  execution_status?: string;
  overall_status?: string;
};

const agents = [
  { name: "Shipment Risk Agent", role: "Classifies shipment risk from operational status and stated concerns.", key: "risk_assessment" },
  { name: "Policy Research Agent", role: "Retrieves relevant evidence from the indexed knowledge base.", key: "policy_research" },
  { name: "Carrier Strategy Agent", role: "Prepares carrier follow-up and escalation recommendations.", key: "carrier_strategy" },
  { name: "Customer Communication Agent", role: "Drafts a customer update for review; it does not send it.", key: "customer_communication" },
  { name: "Supervisor Agent", role: "Consolidates the results and preserves the human approval gate.", key: "supervisor" }
];

function pretty(value: string) {
  return (value || "").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

export default function AgentStudioPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [shipmentId, setShipmentId] = useState("");
  const [concern, setConcern] = useState("");
  const [agentStatus, setAgentStatus] = useState<Record<string, unknown> | null>(null);
  const [workflowStatus, setWorkflowStatus] = useState<Record<string, unknown> | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeStatus | null>(null);
  const [report, setReport] = useState<Investigation | null>(null);
  const [query, setQuery] = useState("");
  const [reviewerToken, setReviewerToken] = useState("");
  const reviewerTokenRef = useRef(reviewerToken);
  useEffect(() => { reviewerTokenRef.current = reviewerToken; }, [reviewerToken]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [updated, setUpdated] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    const requests = await Promise.allSettled([
      fetch(API + "/api/v1/agents/status", { cache: "no-store" }),
      fetch(API + "/api/v1/multi-agent/status", { cache: "no-store" }),
      fetch(API + "/api/v1/knowledge/status", {
        cache: "no-store",
        headers: reviewerTokenRef.current.trim() ? { "X-Demo-Reviewer-Token": reviewerTokenRef.current.trim() } : {}
      }),
      fetch(API + "/api/v1/shipments?limit=100", { cache: "no-store" })
    ]);
    const read = async (index: number) => {
      const item = requests[index];
      if (item.status !== "fulfilled" || !item.value.ok) return null;
      return item.value.json();
    };
    const [single, multi, kb, shipmentPayload] = await Promise.all([0,1,2,3].map(read));
    if (single) setAgentStatus(single);
    if (multi) setWorkflowStatus(multi);
    if (kb) setKnowledge(kb);
    if (shipmentPayload) {
      const rows = Array.isArray(shipmentPayload.shipments) ? shipmentPayload.shipments : [];
      setShipments(rows);
      setShipmentId(current => current || rows[0]?.external_id || "");
    }
    if (!single && !multi && !kb && !shipmentPayload) {
      setError("The backend could not be reached. Check the API service and try again.");
    }
    setUpdated(new Date().toLocaleTimeString());
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function runWorkflow() {
    if (!shipmentId || busy) return;
    if (!reviewerToken.trim()) {
      setError("Enter the reviewer token before running the private shipment investigation.");
      return;
    }
    setBusy("workflow"); setError(""); setNotice(""); setReport(null);
    try {
      const response = await fetch(API + "/api/v1/multi-agent/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Demo-Reviewer-Token": reviewerToken.trim() },
        body: JSON.stringify({ shipment_id: shipmentId, concern })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Agent workflow failed.");
      setReport(data);
      setNotice("Investigation completed. No operational action was executed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Agent workflow failed.");
    } finally { setBusy(""); }
  }

  async function uploadDocument() {
    if (!file || busy) return;
    if (!reviewerToken.trim()) {
      setError("Enter the reviewer token before uploading a document.");
      return;
    }
    setBusy("upload"); setError(""); setNotice("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(API + "/api/v1/knowledge/ingest", {
        method: "POST",
        headers: { "X-Demo-Reviewer-Token": reviewerToken.trim() },
        body
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Document indexing failed.");
      setNotice(data.message + ": " + data.document + " · " + data.chunks_added + " chunks.");
      setFile(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document indexing failed.");
    } finally { setBusy(""); }
  }

  async function searchKnowledge() {
    if (query.trim().length < 3 || busy) return;
    if (!reviewerToken.trim()) {
      setError("Enter the reviewer token before searching private knowledge documents.");
      return;
    }
    setBusy("search"); setError(""); setNotice(""); setEvidence([]);
    try {
      const response = await fetch(API + "/api/v1/knowledge/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Demo-Reviewer-Token": reviewerToken.trim()
        },
        body: JSON.stringify({ query, top_k: 5 })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Knowledge search failed.");
      setEvidence(Array.isArray(data.evidence) ? data.evidence : []);
      setNotice(data.result_count + " evidence passages retrieved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Knowledge search failed.");
    } finally { setBusy(""); }
  }

  const completed = Number(report?.agents_completed || 0);
  const evidenceCount = Number(report?.policy_research?.evidence_count || 0);

  return (
    <main className="app-shell agent-studio-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Bot size={22}/></div><div><strong>OPERATIONAL</strong><span>GENIUS</span></div></div>
        <div className="workspace"><span className="workspace-dot"/> DEMO LOGISTICS CO.</div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item" href="/shipments">Shipments</Link>
          <Link className="nav-item" href="/incidents">Incidents</Link>
          <Link className="nav-item" href="/ai-operations">AI Operations</Link>
          <Link className="nav-item active" href="/agent-studio" aria-current="page">Agent Studio</Link>
          <Link className="nav-item" href="/approvals">Approvals</Link>
          <Link className="nav-item" href="/executions">Executions</Link>
          <Link className="nav-item" href="/integrations">Integrations</Link>
          <Link className="nav-item" href="/analytics">Analytics</Link>
        </nav>
        <div className="sidebar-bottom"><span className="online-dot"/> Human approval required</div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><Link href="/" style={{color:"inherit",textDecoration:"none"}}>Workspace</Link><span>/</span> Agent Studio</div>
          <div className="top-actions"><div className="demo-label">SIMULATED OPERATIONS</div><button className="icon-button" onClick={() => void refresh()} aria-label="Refresh"><RefreshCw size={17}/></button></div>
        </header>

        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><span/> STAGE 15 · AGENT CONTROL PLANE</div><h1>Agent Studio</h1><p>Inspect the multi-agent workflow, test knowledge retrieval and run shipment investigations with a human approval gate.</p></div>
            <div className="date-box"><Clock3 size={15}/> Updated {updated || "Loading"}</div>
          </section>

          <section className="metric-grid">
            <article className="metric-card"><div className="metric-top">Agent workflow <Workflow size={17}/></div><div className="metric-value" style={{fontSize:20}}>{workflowStatus ? pretty(String(workflowStatus.status || "available")) : "—"}</div><div className="metric-change"><span>Sequential LangGraph</span></div></article>
            <article className="metric-card"><div className="metric-top">Configured agents <Bot size={17}/></div><div className="metric-value">5</div><div className="metric-change"><span>Risk through supervisor</span></div></article>
            <article className="metric-card"><div className="metric-top">Knowledge documents <BookOpen size={17}/></div><div className="metric-value">{knowledge?.document_count ?? "—"}</div><div className="metric-change"><span>{knowledge?.chunk_count ?? 0} indexed passages</span></div></article>
            <article className="metric-card"><div className="metric-top">Execution gate <ShieldCheck size={17}/></div><div className="metric-value" style={{fontSize:20}}>Human</div><div className="metric-change"><span>Automatic execution disabled</span></div></article>
          </section>

          <article className="panel" style={{padding:20,marginBottom:17}}>
            <div className="panel-heading"><div><h2>Agent roster</h2><p>Roles reflect the configured workflow; runtime status is verified by the backend endpoints above.</p></div><span className="live-tag"><span/> {agentStatus ? pretty(String(agentStatus.status || "available")) : "STATUS UNKNOWN"}</span></div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(205px,1fr))",gap:12}}>
              {agents.map((agent,index)=><div key={agent.key} style={{background:"#131e30",border:"1px solid #26374d",borderRadius:8,padding:14}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}><span style={{fontSize:10,color:"#83b8ff",fontWeight:700}}>AGENT 0{index+1}</span><Bot size={17} color="#8abaff"/></div>
                <strong style={{fontSize:12}}>{agent.name}</strong>
                <p style={{fontSize:11,color:"#91a0b5",lineHeight:1.55,minHeight:52}}>{agent.role}</p>
                <div style={{fontSize:10,color:report && completed >= index+1 ? "#5fdaa9" : "#8b9ab0",display:"flex",alignItems:"center",gap:6}}>{report && completed >= index+1 ? <CheckCircle2 size={13}/> : <Activity size={13}/>} {report && completed >= index+1 ? "Completed in latest run" : "Configured"}</div>
              </div>)}
            </div>
          </article>

          <article className="panel" style={{padding:20,marginBottom:17}}>
            <div className="panel-heading"><div><h2>Run an investigation</h2><p>Uses a shipment already in the database. The workflow produces recommendations only.</p></div><span className="demo-label">NO AUTOMATIC EXECUTION</span></div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:13}}>
              <label style={{display:"grid",gap:7,fontSize:11,color:"#aab8cb"}}>SHIPMENT
                <select value={shipmentId} onChange={e=>setShipmentId(e.target.value)} style={{background:"#131e30",color:"#edf3fc",border:"1px solid #30415a",padding:11,borderRadius:6}}>
                  {shipments.map(row=><option key={row.external_id} value={row.external_id}>{row.external_id} · {row.origin} → {row.destination} · {pretty(row.status)}</option>)}
                </select>
              </label>
              <label style={{display:"grid",gap:7,fontSize:11,color:"#aab8cb"}}>OPERATIONAL CONCERN
                <input value={concern} onChange={e=>setConcern(e.target.value)} maxLength={1000} placeholder="Optional context for the risk review" style={{background:"#131e30",color:"#edf3fc",border:"1px solid #30415a",padding:11,borderRadius:6}}/>
              </label>
            </div>
            <button className="text-button" disabled={!shipmentId || !!busy} onClick={() => void runWorkflow()} style={{marginTop:14,background:"#244a78",color:"#fff",padding:"10px 15px",borderRadius:6,opacity:busy ? .6 : 1}}>{busy === "workflow" ? "Running agents…" : "Run five-agent workflow"}</button>
            {report && <div style={{marginTop:17,borderTop:"1px solid #26374d",paddingTop:15}}>
              <div className="metric-grid">
                <div className="metric-card"><div className="metric-top">Risk assessment <AlertTriangle size={16}/></div><div className="metric-value">{pretty(report.risk_assessment?.risk_level || "unknown")}</div></div>
                <div className="metric-card"><div className="metric-top">Policy evidence <FileSearch size={16}/></div><div className="metric-value">{evidenceCount}</div></div>
                <div className="metric-card"><div className="metric-top">Agents completed <CheckCircle2 size={16}/></div><div className="metric-value">{completed}/5</div></div>
                <div className="metric-card"><div className="metric-top">Execution <ShieldCheck size={16}/></div><div className="metric-value" style={{fontSize:17}}>Not run</div></div>
              </div>
              <p style={{fontSize:12,color:"#aab8cb"}}>{report.risk_assessment?.reason || "Investigation complete."} · {pretty(report.overall_status || "completed")}</p>
              {(report.carrier_strategy?.recommended_actions || []).map((action,index)=><p key={index} style={{fontSize:12,color:"#c5d2e4"}}>• {action}</p>)}
              {report.customer_communication?.draft && <details style={{marginTop:12,color:"#aab8cb",fontSize:12}}><summary>Review customer communication draft (not sent)</summary><pre style={{whiteSpace:"pre-wrap",fontFamily:"inherit",background:"#0b1321",padding:12,borderRadius:7}}>{report.customer_communication.draft}</pre></details>}
              {(report.policy_research?.evidence || []).map((item,index)=><div key={index} style={{background:"#131e30",padding:12,borderRadius:7,marginTop:9}}><strong style={{fontSize:11}}>{item.source || "Knowledge source"} · Page {item.page ?? "—"}</strong><p style={{fontSize:11,color:"#9eacc0",lineHeight:1.55}}>{item.text}</p></div>)}
              <p style={{fontSize:10,color:"#69dcae",marginTop:12}}>Human approval required: {report.approval_required ? "Yes" : "No"} · Execution performed: {report.execution_performed ? "Yes" : "No"}</p>
            </div>}
          </article>

          <article className="panel" style={{padding:20,marginBottom:17}}>
            <div className="panel-heading"><div><h2>Knowledge workspace</h2><p>Upload policy documents and inspect retrieved passages. Supported formats: PDF, TXT and Markdown (15 MB maximum).</p></div><BookOpen size={19}/></div>
            <p style={{fontSize:11,color:"#aab8cb",lineHeight:1.6,marginBottom:12}}>Document upload and private knowledge search require reviewer authentication. The token is held only in this page&apos;s memory and sent over HTTPS; it is not saved in browser storage.</p>
            <label style={{display:"grid",gap:8,fontSize:11,color:"#aab8cb",maxWidth:440,marginBottom:14}}>REVIEWER TOKEN
              <input type="password" value={reviewerToken} onChange={e=>setReviewerToken(e.target.value)} autoComplete="off" placeholder="Enter DEMO_REVIEWER_TOKEN" style={{background:"#131e30",color:"#edf3fc",border:"1px solid #30415a",padding:11,borderRadius:6}}/>
            </label>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:13,alignItems:"end"}}>
              <label style={{display:"grid",gap:8,fontSize:11,color:"#aab8cb"}}>DOCUMENT TO INDEX
                <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" onChange={e=>setFile(e.target.files?.[0] || null)} style={{fontSize:11,color:"#aab8cb"}}/>
              </label>
              <button className="text-button" disabled={!file || !!busy} onClick={() => void uploadDocument()} style={{background:"#244a78",color:"#fff",padding:"10px 15px",borderRadius:6,justifySelf:"start"}}><Upload size={14}/> {busy === "upload" ? "Indexing…" : "Upload and index"}</button>
            </div>
            <div style={{display:"flex",gap:9,marginTop:17,flexWrap:"wrap"}}>
              <input value={query} onChange={e=>setQuery(e.target.value)} maxLength={2000} placeholder="Search indexed policies, SOPs or procedures…" style={{flex:"1 1 240px",background:"#131e30",color:"#edf3fc",border:"1px solid #30415a",padding:11,borderRadius:6}}/>
              <button className="text-button" disabled={query.trim().length<3 || !!busy} onClick={() => void searchKnowledge()} style={{background:"#244a78",color:"#fff",padding:"10px 15px",borderRadius:6}}><Search size={14}/> {busy === "search" ? "Searching…" : "Search knowledge"}</button>
            </div>
            <div style={{fontSize:10,color:"#8292a8",marginTop:10}}>{knowledge?.retrieval_engine || "Retrieval engine status unavailable"} · {knowledge?.document_count ?? 0} documents · {knowledge?.chunk_count ?? 0} passages</div>
            {evidence.map((item,index)=><div key={index} style={{background:"#131e30",border:"1px solid #26374d",padding:12,borderRadius:7,marginTop:10}}><strong style={{fontSize:11}}>{item.source || "Source"} · Page {item.page ?? "—"} · Score {Number(item.similarity || 0).toFixed(3)}</strong><p style={{fontSize:11,color:"#9eacc0",lineHeight:1.6}}>{item.text}</p></div>)}
          </article>

          {error && <p role="alert" style={{color:"#ff9c9c",fontSize:12}}>{error}</p>}
          {notice && <p role="status" style={{color:"#6eddb3",fontSize:12}}>{notice}</p>}
          <div style={{fontSize:10,color:"#8292a8",lineHeight:1.6,marginTop:12}}>Agent Studio is a controlled demo workspace. Investigations and knowledge retrieval do not execute carrier actions or send customer messages. Document uploads add content to the configured knowledge index.</div>
        </div>
      </section>
    </main>
  );
}
