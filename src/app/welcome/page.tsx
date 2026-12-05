"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ms } from "@/components/ui";
import { useApp } from "@/lib/store";

export default function Welcome() {
  const router = useRouter();
  const startGuest = useApp((s) => s.startGuest);
  const say = useApp((s) => s.say);

  const guest = async () => {
    await startGuest();
    say("Browsing as a guest. Sign in anytime to save.");
    router.replace("/");
  };

  return (
    <main className="welcome" style={{ minHeight: "100dvh", background: "#FBEFE6", color: "#2B1420", display: "flex", flexDirection: "column", alignItems: "center", animation: "skIn 300ms" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/shazia-greeting.gif" alt="Shazia waving hello next to the Shazia's Kitchen Friend logo" style={{ width: "100%", height: "auto", marginTop: "calc(var(--safe-top) + 56px)" }} />
      <div style={{ padding: "18px 28px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
        <h1 className="serif" style={{ margin: 0, fontSize: 28, lineHeight: 1.12 }}>Confused about what to cook?</h1>
        <span style={{ fontSize: 16, color: "#5E4350" }}>Shazia has an idea.</span>
      </div>
      <div style={{ marginTop: "auto", width: "100%", padding: "24px 24px calc(30px + var(--safe-bottom))", display: "flex", flexDirection: "column", gap: 10 }}>
        <Link href="/signin" className="btn btn-primary" style={{ background: "#D91E63" }}>
          <Ms n="login" />
          Sign In
        </Link>
        <button className="btn" onClick={guest} style={{ height: 52, border: "1.5px solid rgba(43,20,32,0.16)", background: "#FFFFFF", color: "#2B1420", fontSize: 15, fontWeight: 700 }}>
          <Ms n="person_outline" />
          Continue as Guest
        </button>
        <Link href="/signin?mode=create" style={{ height: 36, display: "flex", alignItems: "center", justifyContent: "center", color: "#5E4350", fontSize: 13, fontWeight: 600 }}>
          New here?&nbsp;<b style={{ color: "#C2185B" }}>Create an account</b>
        </Link>
      </div>
    </main>
  );
}
