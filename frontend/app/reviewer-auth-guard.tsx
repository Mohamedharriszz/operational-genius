"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const PUBLIC_PATHS = ["/", "/login"];

export default function ReviewerAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const isPublic = PUBLIC_PATHS.includes(pathname);

  useEffect(() => {
    let active = true;
    if (isPublic) {
      setReady(true);
      return () => { active = false; };
    }
    fetch("/api/auth/session", { cache: "no-store" })
      .then(response => response.ok ? response.json() : { authenticated: false })
      .then(data => {
        if (!active) return;
        if (data.authenticated) setReady(true);
        else router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      })
      .catch(() => router.replace(`/login?next=${encodeURIComponent(pathname)}`));
    return () => { active = false; };
  }, [isPublic, pathname, router]);

  if (!isPublic && !ready) {
    return <main className="reviewer-auth-loading" role="status">Checking reviewer session…</main>;
  }
  return <>{children}</>;
}
