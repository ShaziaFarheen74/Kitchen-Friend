"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DemoBadge, Ms, Overline, Seg, Shazia, TopBar, useBack } from "@/components/ui";
import { post, ApiError } from "@/lib/api";
import { FIX_PROBLEMS } from "@/lib/data/content";
import { useApp } from "@/lib/store";
import type { FixPlan } from "@/lib/types";

const DISH_TYPES = ["Curry or gravy", "Dal", "Rice", "Dry sabzi"];

function Fix() {
  const params = useSearchParams();
  const router = useRouter();
  const back = useBack();
  const say = useApp((s) => s.say);
  const recipe = useApp((s) => s.recipe);
  const fromCook = params.get("from") === "cook";
  const rid = params.get("rid");
  const stepNo = Number(params.get("step") || 0);
  const r = rid ? recipe(rid) : null;

  const [problem, setProblem] = useState<string | null>(params.get("problem") && FIX_PROBLEMS[params.get("problem")!] ? params.get("problem") : null);
  const [dish, setDish] = useState<string | null>(null);
  const [sev, setSev] = useState<"A little" | "Quite a lot" | null>(null);
  const [plan, setPlan] = useState<(FixPlan & { demo?: boolean }) | null>(null);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);

  const reset = () => { setPlan(null); setDone({}); };
  const go = async () => {
    if (!problem) return;
    setBusy(true);
    try {
      setPlan(await post<FixPlan & { demo?: boolean }>("/api/ai/fix", {
        problem, dishType: dish, severity: sev, dishName: params.get("dish"), stepText: r && stepNo ? r.steps[stepNo - 1]?.text ?? null : null,
      }));
    } catch (e) {
      say(e instanceof ApiError ? e.message : "Couldn't get a fix. Please try again.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="screen">
      <TopBar title="Fix my dish" sub="Most dishes can be rescued. Let's take a look." right={<DemoBadge show={!!plan?.demo} />} />
      <div className="screen-body">
        <div className="stack gap10">
          <Overline>What went wrong?</Overline>
          <div className="grid4">
            {Object.entries(FIX_PROBLEMS).map(([k, p]) => {
              const on = problem === k;
              return (
                <button key={k} aria-pressed={on} onClick={() => { setProblem(k); reset(); }}
                  style={{ height: 82, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, padding: 4, borderRadius: 18, border: `1.5px solid ${on ? "var(--heat)" : "var(--line)"}`, background: on ? "var(--heatTint)" : "var(--surface)", color: "var(--ink)", cursor: "pointer" }}>
                  <Ms n={p.icon} size={24} style={{ color: on ? "var(--heat)" : "var(--ink2)" }} />
                  <span style={{ fontSize: 11, fontWeight: 700, textAlign: "center", lineHeight: 1.2 }}>{p.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {problem ? (
          <div className="stack gap12" style={{ animation: "skIn 240ms" }}>
            <Overline>What kind of dish?</Overline>
            <div className="row wrap gap8">
              {DISH_TYPES.map((n) => <button key={n} className="chip plain" aria-pressed={dish === n} onClick={() => { setDish(n); reset(); }}>{n}</button>)}
            </div>
            <Overline>How bad is it?</Overline>
            <Seg r14 label="How bad is it" value={sev} onChange={(v) => { setSev(v); reset(); }} options={[["A little", "A little"], ["Quite a lot", "Quite a lot"]]} />
            {!plan ? (
              <button className="btn btn-primary" onClick={go} disabled={busy}>
                {busy ? <span className="spinner" style={{ width: 20, height: 20 }} /> : <Ms n="healing" />}
                {busy ? "Thinking…" : "Help Me Fix It"}
              </button>
            ) : null}
          </div>
        ) : null}

        {plan ? (
          <div className="stack gap12" style={{ animation: "skIn 280ms" }}>
            <div className="row gap10" style={{ alignItems: "flex-start" }}>
              <Shazia size={32} />
              <div className="bubble-bot">{plan.message}</div>
            </div>
            <div className="list">
              {plan.steps.map((s, i) => {
                const on = !!done[i];
                return (
                  <button key={i} role="checkbox" aria-checked={on} onClick={() => setDone((d) => ({ ...d, [i]: !d[i] }))} className="row gap12"
                    style={{ alignItems: "flex-start", padding: 14, border: "none", background: "transparent", color: "var(--ink)", textAlign: "left", opacity: on ? 0.6 : 1, cursor: "pointer" }}>
                    <Ms n={on ? "check_circle" : "radio_button_unchecked"} fill size={24} style={{ color: on ? "var(--fresh)" : "var(--ink3)" }} />
                    <span className="stack" style={{ gap: 3 }}>
                      <span style={{ fontSize: 15, fontWeight: 700 }}>{i + 1}. {s.title}</span>
                      <span style={{ fontSize: 13, lineHeight: 1.5, color: "var(--ink2)" }}>{s.detail}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {plan.startOverWhen ? (
              <div className="note t-danger" style={{ color: "var(--ink)" }}><Ms n="report" style={{ color: "var(--danger)" }} /><span><b>When to start over:</b> {plan.startOverWhen}</span></div>
            ) : null}
          </div>
        ) : null}
      </div>
      {plan ? (
        <div className="footer row" style={{ gap: 10 }}>
          <Link href="/chat" className="btn btn-secondary" style={{ flex: 1, height: 54, fontSize: 14 }}>Ask Shazia</Link>
          {fromCook ? (
            <button className="btn btn-primary" style={{ flex: 1.5, fontSize: 15 }} onClick={back}>Back to Step {stepNo || 1}</button>
          ) : (
            <button className="btn btn-primary" style={{ flex: 1.5, fontSize: 15 }} onClick={() => { router.replace("/"); say("Glad we fixed it"); }}>It&apos;s Fixed</button>
          )}
        </div>
      ) : null}
    </main>
  );
}

export default function Page() {
  return <Suspense><Fix /></Suspense>;
}
