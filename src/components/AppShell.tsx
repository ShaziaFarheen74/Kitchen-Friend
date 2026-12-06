"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useApp } from "@/lib/store";
import { Ms, Shazia, navHistory } from "@/components/ui";
import { BottomNav, NAV_ITEMS } from "@/components/BottomNav";

/** Screens you can see without an account or guest session. */
const PUBLIC = ["/welcome", "/signin", "/offline"];
const NAV = NAV_ITEMS.map(([href]) => href);

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const status = useApp((s) => s.status);
  const account = useApp((s) => s.account);
  const toast = useApp((s) => s.toast);
  const boot = useApp((s) => s.boot);

  useEffect(() => {
    boot();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [boot]);

  useEffect(() => {
    if (navHistory.last !== path) {
      navHistory.depth += 1;
      navHistory.last = path;
    }
  }, [path]);

  // Route guards
  useEffect(() => {
    if (status === "welcome" && !PUBLIC.includes(path)) router.replace("/welcome");
    if (status === "ready") {
      if (account?.kind === "user" && (path === "/welcome" || path === "/signin")) router.replace("/");
      else if (account?.kind === "guest" && path === "/welcome") router.replace("/");
    }
  }, [status, account, path, router]);

  const gated = status === "booting" || (status === "welcome" && !PUBLIC.includes(path));

  return (
    <div className="app">
      {gated ? (
        <div className="boot" aria-busy="true" aria-label="Loading">
          <Shazia />
        </div>
      ) : (
        children
      )}
      {!gated && NAV.includes(path) && status === "ready" ? <BottomNav /> : null}
      {toast ? (
        <div className="toast-wrap" role="status" aria-live="polite">
          <div className={`toast${toast.err ? " err" : ""}`}>
            <Ms n={toast.err ? "error" : "check_circle"} fill />
            {toast.msg}
          </div>
        </div>
      ) : null}
    </div>
  );
}
