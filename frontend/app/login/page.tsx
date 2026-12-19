"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, LockKeyhole, ArrowRight, LoaderCircle } from "lucide-react";

export default function ReviewerLoginPage() {
  const router = useRouter();
  const [nextPath, setNextPath] = useState("/approvals");
  const [credential, setCredential] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("next") || "/approvals";
    setNextPath(requested.startsWith("/") && !requested.startsWith("//") ? requested : "/approvals");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
        cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Sign-in failed.");
      router.replace(nextPath);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="reviewer-login-shell">
      <section className="reviewer-login-card">
        <div className="reviewer-login-brand"><span><ShieldCheck size={22}/></span><div><strong>OPERATIONAL GENIUS</strong><small>REVIEWER ACCESS</small></div></div>
        <div className="reviewer-login-heading"><div className="reviewer-login-lock"><LockKeyhole size={20}/></div><h1>Reviewer sign in</h1><p>Sign in to access protected operations, approvals, incident controls and audit records.</p></div>
        <form onSubmit={submit}>
          <label htmlFor="reviewer-credential">Demo reviewer credential</label>
          <input id="reviewer-credential" type="password" value={credential} onChange={event => setCredential(event.target.value)} autoComplete="current-password" required minLength={1} placeholder="Enter reviewer credential"/>
          {error && <p className="reviewer-login-error" role="alert">{error}</p>}
          <button type="submit" disabled={busy || !credential}>{busy ? <><LoaderCircle size={16} className="reviewer-spin"/> Verifying…</> : <>Sign in securely <ArrowRight size={16}/></>}</button>
        </form>
        <p className="reviewer-login-note"><LockKeyhole size={13}/> Credential is verified server-side and never stored in browser storage.</p>
        <Link className="reviewer-login-back" href="/">Back to public overview</Link>
      </section>
    </main>
  );
}
