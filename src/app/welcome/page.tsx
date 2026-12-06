"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ms } from "@/components/ui";
import { useApp } from "@/lib/store";

/** First visit only: who Shazia is, then straight into the app. No account needed. */
export default function Welcome() {
  const router = useRouter();
  const startGuest = useApp((s) => s.startGuest);

  const start = async () => {
    await startGuest();
    router.replace("/");
  };

  return (
    <main className="welcome" style={{ minHeight: "100dvh", background: "#FBEFE6", color: "#2B1420", display: "flex", flexDirection: "column", alignItems: "center", animation: "skIn 300ms" }}>
      <div style={{ position: "relative", width: "100%", marginTop: "calc(var(--safe-top) + 40px)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/shazia-greeting.gif" alt="Shazia waving hello" style={{ width: "100%", height: "auto", display: "block" }} />
        <div aria-hidden style={{ position: "absolute", top: "1%", right: 0, width: "62%", height: "40%", background: "radial-gradient(ellipse at 55% 50%, rgba(253,246,240,0.96) 45%, rgba(253,246,240,0) 72%)" }} />
        <div style={{ position: "absolute", top: "6%", right: "3%", width: "56%", textAlign: "center", lineHeight: 1 }}>
          <span style={{ display: "block", fontSize: "clamp(16px, 4.6vw, 22px)", lineHeight: 1 }} aria-hidden>👩‍🍳</span>
          <span className="serif" style={{ display: "block", fontSize: "clamp(30px, 9vw, 42px)", color: "#4A1530" }}>Shazia AI</span>
          <span className="serif" style={{ display: "block", fontSize: "clamp(22px, 6.6vw, 31px)", color: "#C2185B", fontStyle: "italic", marginTop: 2 }}>Kitchen Friend</span>
          <span style={{ display: "block", width: "70%", height: 3, margin: "8px auto 0", borderRadius: 3, background: "#FFB627" }} />
        </div>
      </div>
      <div style={{ padding: "18px 28px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center" }}>
        <h1 className="serif" style={{ margin: 0, fontSize: 30, lineHeight: 1.12 }}>Confused about what to cook?</h1>
        <span style={{ fontSize: 16, lineHeight: 1.5, color: "#5E4350" }}>
          Recipes from every state of India, and Shazia to tell you what you can make with what you have.
        </span>
      </div>
      <div style={{ marginTop: "auto", width: "100%", padding: "24px 24px calc(30px + var(--safe-bottom))", display: "flex", flexDirection: "column", gap: 10 }}>
        <button className="btn btn-primary" onClick={start} style={{ background: "#D91E63" }}>
          Let&apos;s Get Cooking
          <Ms n="arrow_forward" />
        </button>
        <span style={{ textAlign: "center", fontSize: 13, color: "#5E4350" }}>
          Free to use · No sign-up needed ·{" "}
          <Link href="/signin" style={{ color: "#C2185B", fontWeight: 700 }}>Sign in</Link>
        </span>
      </div>
    </main>
  );
}
