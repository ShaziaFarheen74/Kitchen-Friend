"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PrefsForm } from "@/components/PrefsForm";
import { useApp } from "@/lib/store";

export default function Onboarding() {
  const router = useRouter();
  const data = useApp((s) => s.data);
  const { savePrefs, say } = useApp.getState();
  const [prefs, setPrefs] = useState(data.prefs);

  const finish = (save: boolean) => {
    savePrefs(save ? prefs : data.prefs, { onboarded: true });
    if (save) say("All set. Welcome to your kitchen");
    router.replace("/");
  };

  return (
    <main className="screen">
      <div className="screen-body" style={{ paddingTop: "calc(var(--safe-top) + 24px)", gap: 20 }}>
        <div className="stack gap8">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="badge-demo">ABOUT 30 SECONDS</span>
            <button onClick={() => finish(false)} style={{ height: 40, border: "none", background: "none", color: "var(--ink2)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Skip for now</button>
          </div>
          <h1 className="serif" style={{ margin: 0, fontSize: 32, lineHeight: 1.05 }}>
            Welcome{data.name ? `, ${data.name}` : ""}! Let&apos;s make Shazia <em className="brand">yours.</em>
          </h1>
          <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>Everything is optional. You can change it any time in Profile.</span>
        </div>
        <PrefsForm value={prefs} onChange={setPrefs} />
      </div>
      <div className="footer">
        <button className="btn btn-primary" onClick={() => finish(true)}>Save &amp; Start Cooking</button>
      </div>
    </main>
  );
}
