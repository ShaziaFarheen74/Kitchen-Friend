"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DemoBadge, Dots, Ms, Photo, Shazia, Sheet } from "@/components/ui";
import { post, ApiError } from "@/lib/api";
import { COOK_QUICK_QUESTIONS } from "@/lib/data/content";
import { useApp } from "@/lib/store";

type Msg = { me: boolean; text: string };

export default function Cook() {
  const { id: raw } = useParams<{ id: string }>();
  const id = decodeURIComponent(raw);
  const router = useRouter();
  const r = useApp((s) => s.recipe(id));
  const session = useApp((s) => s.data.cook);
  // Opened straight from a link or after a reload: fetch the recipe from the library.
  const [looking, setLooking] = useState(() => !useApp.getState().recipe(id));
  useEffect(() => {
    if (useApp.getState().recipe(id)) return setLooking(false);
    useApp.getState().loadRecipe(id).catch(() => null).finally(() => setLooking(false));
  }, [id]);
  const { startCook, setCookStep, finishCook, rate, say } = useApp.getState();

  const step = session?.recipeId === id ? Math.min(session.step, Math.max(0, (r?.steps.length ?? 1) - 1)) : 0;
  const cur = r?.steps[step];

  // Timer counts against the wall clock so it stays right if the phone sleeps.
  const [secs, setSecs] = useState(cur?.timerSec ?? 0);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [ask, setAsk] = useState(false);
  const [done, setDone] = useState(false);
  const [stars, setStars] = useState(0);
  const rang = useRef(false);

  useEffect(() => {
    if (r && session?.recipeId !== id && !done) startCook(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, r?.id]);

  useEffect(() => {
    setSecs(cur?.timerSec ?? 0);
    setEndAt(null);
    rang.current = false;
  }, [step, cur?.timerSec]);

  useEffect(() => {
    if (!endAt || paused) return;
    const iv = setInterval(() => {
      const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      setSecs(left);
      if (left === 0) {
        setEndAt(null);
        if (!rang.current) { rang.current = true; chime(); }
      }
    }, 250);
    return () => clearInterval(iv);
  }, [endAt, paused]);

  // Keep the screen awake while cooking (where the browser supports it).
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);

  if (!r && looking)
    return (
      <main className="screen" style={{ alignItems: "center", justifyContent: "center" }}>
        <span className="spinner" style={{ width: 36, height: 36 }} aria-label="Loading recipe" />
      </main>
    );
  if (!r || !r.complete || !cur) {
    return (
      <main className="screen" style={{ alignItems: "center", justifyContent: "center", padding: 24, gap: 12, textAlign: "center" }}>
        <Shazia size={72} />
        <span className="serif" style={{ fontSize: 26 }}>Let&apos;s open the recipe first</span>
        <Link className="btn btn-primary" href={r ? `/recipe/${encodeURIComponent(id)}` : "/"} style={{ width: "100%", maxWidth: 320 }}>{r ? "Open Recipe" : "Back to Kitchen"}</Link>
      </main>
    );
  }

  const total = r.steps.length;
  const goStep = (i: number) => {
    if (i >= total) {
      finishCook(id);
      setDone(true);
      return;
    }
    setCookStep(Math.max(0, i));
  };
  const toggleTimer = () => {
    if (endAt) { setEndAt(null); return; }
    const s = secs > 0 ? secs : cur.timerSec;
    rang.current = false;
    setSecs(s);
    setEndAt(Date.now() + s * 1000);
  };
  const addMinute = () => {
    if (endAt) setEndAt(endAt + 60000);
    setSecs((s) => s + 60);
    rang.current = false;
  };
  const pause = () => { if (endAt) { setSecs(Math.max(0, Math.round((endAt - Date.now()) / 1000))); setEndAt(null); } setPaused(true); };
  const timerDone = cur.timerSec > 0 && secs === 0;
  const mm = String(Math.floor(secs / 60)).padStart(2, "0"), ss = String(secs % 60).padStart(2, "0");

  if (done)
    return (
      <main style={{ minHeight: "100dvh", padding: "80px 28px 40px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, textAlign: "center", animation: "skIn 320ms" }}>
        <div style={{ width: 110, height: 110, borderRadius: "50%", background: "var(--saffronTint)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Ms n="celebration" fill size={56} style={{ color: "var(--saffronInk)" }} />
        </div>
        <h1 className="serif" style={{ margin: 0, fontSize: 34, lineHeight: 1.05 }}>Enjoy your <em className="brand">{r.name}</em></h1>
        <span className="muted" style={{ fontSize: 15, lineHeight: 1.5 }}>Saved to Recently cooked. How did it turn out?</span>
        <div className="row gap6" role="radiogroup" aria-label="Rate this dish">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => { setStars(n); rate(id, n); say("Thanks! Shazia will remember that"); }}
              style={{ width: 46, height: 46, border: "none", background: "none", color: n <= stars ? "#FFB627" : "var(--line2)", cursor: "pointer" }}>
              <Ms n="star" fill={n <= stars} size={36} />
            </button>
          ))}
        </div>
        <button className="btn btn-primary w100" style={{ marginTop: 12 }} onClick={() => router.replace("/")}>Back to Kitchen</button>
      </main>
    );

  return (
    <main style={{ position: "relative", minHeight: "100dvh", padding: "calc(var(--safe-top) + 14px) 20px calc(24px + var(--safe-bottom))", display: "flex", flexDirection: "column", gap: 14, animation: "skIn 260ms var(--ease)" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="icon-btn" onClick={() => router.push(`/recipe/${encodeURIComponent(id)}`)} aria-label="Exit cook mode"><Ms n="close" /></button>
        <div className="stack" style={{ alignItems: "center", gap: 1 }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>Step {step + 1} of {total}</span>
          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ink3)" }}>{r.name}</span>
        </div>
        <button className="icon-btn" onClick={pause} aria-label="Pause cooking"><Ms n="pause" /></button>
      </div>
      <div className="row" style={{ gap: 4 }}>
        {r.steps.map((_, i) => (
          <button key={i} onClick={() => goStep(i)} aria-label={`Go to step ${i + 1}`} aria-current={i === step ? "step" : undefined} style={{ flex: 1, height: 18, padding: "6px 0", border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center" }}>
            <span style={{ display: "block", width: "100%", height: 6, borderRadius: 3, background: i <= step ? "var(--brand)" : "var(--surface3)", transition: "background 200ms" }} />
          </button>
        ))}
      </div>
      <div style={{ height: 150, flexShrink: 0, borderRadius: 26, overflow: "hidden", background: "var(--surface2)" }}>
        <Photo k="stove" w={800} alt="" />
      </div>
      <p aria-live="polite" style={{ margin: 0, fontSize: 24, lineHeight: 1.3, fontWeight: 700, letterSpacing: "-0.015em", textWrap: "pretty" }}>{cur.text}</p>
      {cur.uses.length ? (
        <div className="row wrap gap6">
          <span className="overline" style={{ marginRight: 2 }}>You need</span>
          {cur.uses.map((g) => <span key={g} style={{ padding: "6px 12px", borderRadius: 9999, background: "var(--brandTint)", color: "var(--brandInk)", fontSize: 13, fontWeight: 700 }}>{g}</span>)}
        </div>
      ) : null}
      {cur.timerSec > 0 ? (
        <div className="row gap10" style={{ padding: "10px 10px 10px 18px", background: "var(--surface)", border: `1.5px solid ${endAt ? "var(--brand)" : "var(--line)"}`, borderRadius: 22 }}>
          <div className="grow stack">
            <span className="overline">{timerDone ? "Done: check the pan" : endAt ? "Timer running" : "Step timer"}</span>
            <span role="timer" style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums", color: timerDone ? "var(--fresh)" : "var(--ink)" }}>{mm}:{ss}</span>
          </div>
          <button onClick={addMinute} style={{ height: 44, padding: "0 12px", borderRadius: 14, border: "none", background: "var(--surface2)", color: "var(--ink)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>+1 min</button>
          <button onClick={toggleTimer} aria-label={endAt ? "Pause timer" : "Start timer"} style={{ width: 54, height: 54, borderRadius: "50%", border: "none", background: "var(--brand)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <Ms n={endAt ? "pause" : timerDone ? "replay" : "play_arrow"} fill size={28} />
          </button>
        </div>
      ) : null}
      <div className="stack gap10" style={{ marginTop: "auto" }}>
        <div className="row gap8">
          <button className="btn btn-tint t-plum grow" onClick={() => setAsk(true)}><Ms n="mic" />Ask Shazia</button>
          <Link className="btn btn-tint t-heat grow" href={`/fix?from=cook&dish=${encodeURIComponent(r.name)}&step=${step + 1}&rid=${encodeURIComponent(id)}`}><Ms n="healing" />Something wrong?</Link>
        </div>
        <div className="row gap10">
          <button className="btn btn-secondary" style={{ flex: 1, height: 58, fontSize: 16, opacity: step === 0 ? 0.4 : 1 }} disabled={step === 0} onClick={() => goStep(step - 1)}>Back</button>
          <button className="btn btn-primary" style={{ flex: 2, height: 58 }} onClick={() => goStep(step + 1)}>
            {step === total - 1 ? "Finish" : "Next Step"}<Ms n="arrow_forward" />
          </button>
        </div>
      </div>

      {paused ? (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Paused">
          <div className="dialog">
            <div>
              <Ms n="pause_circle" size={40} style={{ color: "var(--brandInk)", maxWidth: "none" }} />
              <span className="serif" style={{ fontSize: 26 }}>Paused at step {step + 1}</span>
              <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>Your timer is paused too. Come back whenever you&apos;re ready, and Shazia will remember your place.</span>
              <button className="btn btn-primary w100" onClick={() => setPaused(false)}>Resume Cooking</button>
              <button className="btn btn-secondary w100" style={{ height: 50 }} onClick={() => router.replace("/")}>Back to Kitchen</button>
            </div>
          </div>
        </div>
      ) : null}
      {ask ? <AskSheet recipeName={r.name} stepText={cur.text} stepNumber={step + 1} total={total} onClose={() => setAsk(false)} /> : null}
    </main>
  );
}

function AskSheet({ recipeName, stepText, stepNumber, total, onClose }: { recipeName: string; stepText: string; stepNumber: number; total: number; onClose: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);

  const send = async (q: string) => {
    const t = q.trim();
    if (!t || busy) return;
    setInput("");
    setMsgs((m) => [...m, { me: true, text: t }]);
    setBusy(true);
    try {
      const r = await post<{ answer: string; demo?: boolean }>("/api/ai/cook", { question: t, recipeName, stepText, stepNumber, totalSteps: total });
      setDemo(!!r.demo);
      setMsgs((m) => [...m, { me: false, text: r.answer }]);
    } catch (e) {
      setMsgs((m) => [...m, { me: false, text: e instanceof ApiError ? e.message : "Sorry, I couldn't answer that. Try again?" }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet onClose={onClose} label="Ask while you cook">
      <div className="row gap10">
        <Shazia size={34} />
        <div className="grow stack">
          <span style={{ fontSize: 15, fontWeight: 800 }}>Ask while you cook</span>
          <span style={{ fontSize: 12, color: "var(--ink3)" }}>I&apos;ll keep your place on step {stepNumber}.</span>
        </div>
        <DemoBadge show={demo} />
      </div>
      <div className="stack gap8" style={{ minHeight: 60 }} aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={m.me ? "bubble-me" : "bubble-bot"} style={{ alignSelf: m.me ? "flex-end" : "flex-start", maxWidth: m.me ? "80%" : "85%" }}>{m.text}</div>
        ))}
        {busy ? <div className="bubble-bot" style={{ alignSelf: "flex-start" }}><Dots /></div> : null}
        <div ref={end} />
      </div>
      <div className="row wrap gap6">
        {COOK_QUICK_QUESTIONS.map(([q]) => (
          <button key={q} onClick={() => send(q)} className="chip sm plain" style={{ height: 36, fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>{q}</button>
        ))}
      </div>
      <form className="row gap8" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div className="input grow" style={{ height: 48 }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type your question" aria-label="Ask Shazia" />
        </div>
        <button type="submit" aria-label="Send" className="icon-btn" style={{ width: 48, height: 48, border: "none", background: "var(--brand)", color: "#FFFFFF" }}><Ms n="arrow_upward" /></button>
      </form>
    </Sheet>
  );
}

/** A gentle two-tone chime + vibration when a step timer ends. */
function chime() {
  try {
    navigator.vibrate?.([200, 100, 200]);
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.25);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + i * 0.25 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.25 + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.25);
      o.stop(ctx.currentTime + i * 0.25 + 0.65);
    });
  } catch {}
}
