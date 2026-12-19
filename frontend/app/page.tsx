"use client";

import "./dashboard.css";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight,
  Bot, Boxes, CheckCircle2, ChevronDown, Clock3, FileSearch,
  LayoutDashboard, LifeBuoy, Menu, MoreHorizontal, Package, Search,
  ShieldCheck, Sparkles, Truck, Workflow, Zap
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
type Summary = {
  total_shipments?: number;
  by_status?: Record<string, number>;
  data_source?: string;
};
type Metric = {
  label: string;
  value: number | null;
  detail: string;
  icon: typeof Package;
  tone: "blue" | "amber" | "green" | "violet";
};

const navigation = [
  { label: "Overview", href: "/", icon: LayoutDashboard, group: "workspace" },
  { label: "Shipments", href: "/shipments", icon: Truck, group: "workspace" },
  { label: "Incidents", href: "/incidents", icon: AlertTriangle, group: "workspace" },
  { label: "AI Operations", href: "/ai-operations", icon: Activity, group: "intelligence" },
  { label: "Agent Studio", href: "/agent-studio", icon: Workflow, group: "intelligence" },
  { label: "Approvals", href: "/approvals", icon: ShieldCheck, group: "governance" },
  { label: "Executions", href: "/executions", icon: Zap, group: "governance" },
  { label: "Integrations", href: "/integrations", icon: Boxes, group: "manage" },
  { label: "Analytics", href: "/analytics", icon: Activity, group: "manage" }
];

function titleCase(value: string) {
  return (value || "unknown").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}
function formatCount(value: number) {
  return Number(value || 0).toLocaleString("en-IN");
}
function statusTone(status: string) {
  const value = (status || "").toLowerCase();
  if (value.includes("delay") || value.includes("exception") || value.includes("risk")) return "danger";
  if (value.includes("deliver") || value.includes("complete")) return "success";
  if (value.includes("transit") || value.includes("progress")) return "info";
  return "neutral";
}

export default function Home() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [apiStatus, setApiStatus] = useState<"connecting" | "connected" | "offline">("connecting");
  const [lastUpdated, setLastUpdated] = useState("");
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    async function refreshDashboard() {
      try {
        const response = await fetch("/api/dashboard", { cache: "no-store" });
        if (!response.ok) throw new Error("Dashboard API unavailable");
        const payload = await response.json();
        if (!active) return;
        setSummary(payload.summary || {});
        setShipments(Array.isArray(payload.shipments) ? payload.shipments : []);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        setApiStatus("connected");
      } catch {
        if (active) setApiStatus("offline");
      } finally {
        if (active) setRefreshing(false);
      }
    }
    refreshDashboard();
    const timer = window.setInterval(refreshDashboard, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const counts = summary?.by_status || {};
  const metrics: Metric[] = [
    { label: "Total shipments", value: summary ? Number(summary.total_shipments || 0) : null, detail: "Records in operations database", icon: Package, tone: "blue" },
    { label: "In transit", value: summary ? Number(counts.in_transit || 0) : null, detail: "Currently moving through network", icon: Truck, tone: "violet" },
    { label: "Delayed", value: summary ? Number(counts.delayed || 0) : null, detail: "Require operational attention", icon: AlertTriangle, tone: "amber" },
    { label: "Delivered", value: summary ? Number(counts.delivered || 0) : null, detail: "Marked complete in database", icon: CheckCircle2, tone: "green" }
  ];
  const filteredShipments = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return shipments;
    return shipments.filter(item => [item.external_id, item.origin, item.destination, item.carrier, item.status]
      .some(value => (value || "").toLowerCase().includes(normalized)));
  }, [shipments, query]);
  const total = summary ? Number(summary.total_shipments || 0) : null;
  const statusRows = [
    { label: "In transit", value: summary ? Number(counts.in_transit || 0) : null, tone: "bar-blue" },
    { label: "Delivered", value: summary ? Number(counts.delivered || 0) : null, tone: "bar-green" },
    { label: "Delayed", value: summary ? Number(counts.delayed || 0) : null, tone: "bar-amber" }
  ];

  return (
    <main className="og-app">
      {menuOpen && <button className="og-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={"og-sidebar" + (menuOpen ? " og-sidebar-open" : "")}>
        <Link href="/" className="og-brand" onClick={() => setMenuOpen(false)}>
          <span className="og-brand-mark"><Zap size={20} strokeWidth={2.5} /></span>
          <span className="og-brand-type"><strong>OPERATIONAL</strong><small>GENIUS <i>AI</i></small></span>
        </Link>
        <div className="og-workspace-switch">
          <span className="og-workspace-icon">DL</span>
          <span><strong>Demo Logistics Co.</strong><small>Workspace</small></span>
          <ChevronDown size={15} />
        </div>
        <nav className="og-nav" aria-label="Main navigation">
          <p className="og-nav-label">WORKSPACE</p>
          {navigation.filter(item => item.group === "workspace").map(item => {
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className={"og-nav-link" + (item.href === "/" ? " is-active" : "")} aria-current={item.href === "/" ? "page" : undefined}><Icon size={17} /><span>{item.label}</span>{item.label === "Incidents" && Number(counts.delayed || 0) > 0 && <em>{counts.delayed}</em>}</Link>;
          })}
          <p className="og-nav-label">INTELLIGENCE</p>
          {navigation.filter(item => item.group === "intelligence").map(item => {
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="og-nav-link"><Icon size={17} /><span>{item.label}</span>{item.label === "Agent Studio" && <span className="og-nav-new">AI</span>}</Link>;
          })}
          <p className="og-nav-label">GOVERNANCE</p>
          {navigation.filter(item => item.group === "governance").map(item => {
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="og-nav-link"><Icon size={17} /><span>{item.label}</span></Link>;
          })}
          <p className="og-nav-label">MANAGE</p>
          {navigation.filter(item => item.group === "manage").map(item => {
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="og-nav-link"><Icon size={17} /><span>{item.label}</span></Link>;
          })}
        </nav>
        <div className="og-sidebar-bottom">
          <div className="og-help-link"><LifeBuoy size={16} /><span>Help & documentation</span><ArrowUpRight size={13} /></div>
          <div className="og-profile">
            <span className="og-avatar">MH</span>
            <span><strong>Workspace admin</strong><small>Demo environment</small></span>
            <MoreHorizontal size={17} />
          </div>
        </div>
      </aside>

      <section className="og-main">
        <header className="og-topbar">
          <div className="og-top-left">
            <button className="og-mobile-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={20} /></button>
            <div className="og-breadcrumb"><span>Workspace</span><b>/</b><strong>Overview</strong></div>
          </div>
          <div className="og-top-right">
            <div className="og-command"><Activity size={15} /><span>Operations workspace</span></div>
            <Link href="/login" className="og-refresh" style={{ textDecoration: "none" }}><ShieldCheck size={14} /> Reviewer sign in</Link>
            <span className="og-env-pill"><i /> DEMO ENVIRONMENT</span>
            <span className="og-top-icon" aria-hidden="true"><ShieldCheck size={18} /></span>
            <span className="og-top-avatar">MH</span>
          </div>
        </header>

        <div className="og-content">
          <section className="og-page-heading">
            <div>
              <div className="og-eyebrow"><span /> OPERATIONS INTELLIGENCE</div>
              <h1>Good morning. <span>Here&apos;s your operation.</span></h1>
              <p>Monitor network performance, investigate exceptions, and keep every decision accountable.</p>
            </div>
            <div className="og-heading-actions">
              <span className="og-updated"><Clock3 size={14} /> Updated {lastUpdated || "—"}</span>
              <button className="og-refresh" disabled={refreshing} onClick={() => { setRefreshing(true); fetch("/api/dashboard", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(p => { setSummary(p.summary || {}); setShipments(Array.isArray(p.shipments) ? p.shipments : []); setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })); setApiStatus("connected"); }).catch(() => setApiStatus("offline")).finally(() => setRefreshing(false)); }}><Activity size={15} /> {refreshing ? "Refreshing" : "Refresh"}</button>
            </div>
          </section>

          <section className="og-ai-strip">
            <div className="og-ai-orb"><Sparkles size={21} /></div>
            <div className="og-ai-message"><span className="og-ai-kicker">OPERATIONAL GENIUS INTELLIGENCE</span><strong>Your AI operations workspace is ready.</strong><p>Investigate shipment risk, retrieve policy evidence, and prepare recommended next steps with human review.</p></div>
            <Link href="/agent-studio" className="og-ai-cta">Open Agent Studio <ArrowRight size={15} /></Link>
            <div className="og-ai-status" role="status" aria-live="polite"><span className={apiStatus === "connected" ? "is-online" : apiStatus === "offline" ? "is-offline" : ""} />{apiStatus === "connected" ? "API connected" : apiStatus === "offline" ? "API unavailable" : "Connecting"}</div>
          </section>

          <section className="og-section-head"><div><h2>Network snapshot</h2><p>Current shipment position from the operations database</p></div><span className="og-data-tag"><i /> DATABASE DATA</span></section>
          <section className="og-metrics" aria-label="Shipment metrics">
            {metrics.map(item => {
              const Icon = item.icon;
              return <article className="og-metric-card" key={item.label}><div className="og-metric-top"><span>{item.label}</span><span className={"og-metric-icon " + item.tone}><Icon size={17} /></span></div><strong>{item.value === null ? "—" : formatCount(item.value)}</strong><small>{item.detail}</small></article>;
            })}
          </section>

          <section className="og-main-grid">
            <article className="og-card og-shipments-card">
              <div className="og-card-heading"><div><div className="og-card-title-row"><h2>Shipment activity</h2><span className="og-count-pill">{shipments.length} recent</span></div><p>Latest shipment records across your network</p></div><Link href="/shipments" className="og-link">View all <ArrowUpRight size={14} /></Link></div>
              <div className="og-table-tools"><label className="og-table-search"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search ID, route, carrier..." aria-label="Search shipments" /></label><span className="og-filter-label">Recent records <ChevronDown size={13} /></span></div>
              <div className="og-table-wrap"><table className="og-table"><thead><tr><th>SHIPMENT</th><th>ROUTE</th><th>CARRIER</th><th>STATUS</th><th /></tr></thead><tbody>
                {filteredShipments.slice(0, 7).map(item => <tr key={item.external_id}><td><strong className="og-shipment-id">{item.external_id}</strong><small>{item.source || "Operations database"}</small></td><td><span className="og-route">{item.origin}</span><ArrowRight size={12} /><span className="og-route">{item.destination}</span></td><td>{item.carrier || "—"}</td><td><span className={"og-status " + statusTone(item.status)}><i />{titleCase(item.status)}</span></td><td><MoreHorizontal size={17} className="og-row-more" /></td></tr>)}
                {filteredShipments.length === 0 && <tr><td colSpan={5} className="og-empty">{shipments.length ? "No shipments match your search." : apiStatus === "offline" ? "Shipment data is unavailable. Check the backend connection and refresh." : apiStatus === "connecting" ? "Loading shipment records…" : "No shipment records are currently available."}</td></tr>}
              </tbody></table></div>
              <div className="og-card-foot"><span>Showing up to 7 records from the API response</span><Link href="/shipments">Open shipment register <ArrowRight size={13} /></Link></div>
            </article>

            <article className="og-card og-distribution-card">
              <div className="og-card-heading"><div><h2>Shipment distribution</h2><p>Breakdown by current status</p></div><MoreHorizontal size={18} className="og-muted-icon" /></div>
              <div className="og-distribution-total"><strong>{total === null ? "—" : formatCount(total)}</strong><span>Total records</span></div>
              <div className="og-bars">
                {statusRows.map(row => {
                  const percent = total !== null && total > 0 && row.value !== null ? Math.min(100, (row.value / total) * 100) : 0;
                  return <div className="og-bar-row" key={row.label}><div><span>{row.label}</span><strong>{row.value === null ? "—" : formatCount(row.value)} {row.value !== null && <small>{Math.round(percent)}%</small>}</strong></div><div className="og-bar-track"><span className={row.tone} style={{ width: percent + "%" }} /></div></div>;
                })}
              </div>
              <div className="og-distribution-note"><FileSearch size={15} /><span>Figures reflect database status values, not predictive estimates.</span></div>
            </article>
          </section>

          <section className="og-lower-grid">
            <article className="og-card og-ai-workflow">
              <div className="og-card-heading"><div><h2>AI investigation workflow</h2><p>Five specialist roles. One reviewable outcome.</p></div><span className="og-workflow-badge"><Sparkles size={13} /> MULTI-AGENT</span></div>
              <div className="og-agent-flow">
                <div className="og-agent-step"><span className="og-agent-icon"><Activity size={16} /></span><span><strong>Shipment risk</strong><small>Classify operational risk</small></span><span className="og-step-index">01</span></div>
                <div className="og-agent-step"><span className="og-agent-icon"><FileSearch size={16} /></span><span><strong>Policy research</strong><small>Retrieve supporting evidence</small></span><span className="og-step-index">02</span></div>
                <div className="og-agent-step"><span className="og-agent-icon"><Truck size={16} /></span><span><strong>Carrier strategy</strong><small>Prepare response options</small></span><span className="og-step-index">03</span></div>
                <div className="og-agent-step"><span className="og-agent-icon"><Bot size={16} /></span><span><strong>Customer communication</strong><small>Draft an unsent update</small></span><span className="og-step-index">04</span></div>
                <div className="og-agent-step"><span className="og-agent-icon"><ShieldCheck size={16} /></span><span><strong>Supervisor review</strong><small>Consolidate recommendations</small></span><span className="og-step-index">05</span></div>
              </div>
              <Link href="/agent-studio" className="og-workflow-link">Explore the AI workspace <ArrowRight size={14} /></Link>
            </article>

            <article className="og-card og-trust-card">
              <div className="og-card-heading"><div><h2>Trust & control</h2><p>Built for explainable, supervised operations</p></div><ShieldCheck size={19} className="og-trust-icon" /></div>
              <div className="og-trust-highlight"><span><ShieldCheck size={17} /></span><div><strong>Human approval is required</strong><p>AI recommendations remain separate from execution.</p></div></div>
              <div className="og-trust-list"><div><CheckCircle2 size={15} /><span>Reviewer-protected operations</span><b>ENABLED</b></div><div><CheckCircle2 size={15} /><span>Approval and audit workflow</span><b>ENABLED</b></div><div><CheckCircle2 size={15} /><span>External actions</span><b className="og-simulated">SIMULATED</b></div></div>
              <div className="og-trust-foot">Demo environment · Shipment records are simulated. No real carrier messages are sent.</div>
            </article>
          </section>

          <footer className="og-footer"><span>© Operational Genius</span><span>AI-assisted logistics operations</span><span className="og-footer-state"><i /> {apiStatus === "connected" ? "Connected to API" : apiStatus === "offline" ? "API unavailable" : "Connecting to API"}</span></footer>
        </div>
      </section>
    </main>
  );
}
