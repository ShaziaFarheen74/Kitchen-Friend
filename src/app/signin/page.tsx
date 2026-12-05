"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Ms, Sheet, useBack } from "@/components/ui";
import { post, ApiError } from "@/lib/api";
import { normalizePhone, pinProblem } from "@/lib/pin-rules";
import { deviceAuth } from "@/lib/repo";
import { useApp } from "@/lib/store";

type Mode = "signin" | "create";
type Step = "phone" | "pin" | "confirm";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_CONTACT ?? "";

function SignIn() {
  const params = useSearchParams();
  const router = useRouter();
  const back = useBack("/welcome");
  const backend = useApp((s) => s.backend);
  const account = useApp((s) => s.account);
  const signedIn = useApp((s) => s.signedIn);
  const startGuest = useApp((s) => s.startGuest);
  const say = useApp((s) => s.say);

  const [mode, setMode] = useState<Mode>(params.get("mode") === "create" ? "create" : "signin");
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pin1, setPin1] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [forgot, setForgot] = useState(false);
  const busyRef = useRef(false);

  const valid = normalizePhone(phone);
  const reset = (s: Step = "phone") => { setStep(s); setPin(""); setPin1(""); setErr(""); };
  const wobble = () => [8, -8, 6, -6, 0].forEach((x, i) => setTimeout(() => setShake(x), i * 60));
  const fail = (m: string) => { setPin(""); setErr(m); wobble(); };

  const phoneNext = () => {
    if (!valid) return say("Please enter a valid 10-digit mobile number", true);
    reset("pin");
  };

  async function submit(finalPin: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const p = valid!;
    try {
      if (mode === "signin") {
        if (backend) {
          const r = await post<{ user: { id: string; phone: string; name: string } }>("/api/auth/login", { phone: p, pin: finalPin });
          await signedIn(r.user, { device: false, isNew: false });
          say(r.user.name ? `Welcome back, ${r.user.name}` : "Welcome back");
        } else {
          const r = await deviceAuth.login(p, finalPin);
          if (r.error) return fail(r.error);
          await signedIn({ id: p, phone: p, name: "" }, { device: true, isNew: false });
          const n = useApp.getState().data.name;
          say(n ? `Welcome back, ${n}` : "Welcome back");
        }
        router.replace(useApp.getState().data.onboarded ? "/" : "/onboarding");
      } else {
        if (backend) {
          const r = await post<{ user: { id: string; phone: string; name: string } }>("/api/auth/register", { phone: p, pin: finalPin, name: name.trim() });
          await signedIn(r.user, { device: false, isNew: true });
        } else {
          const r = await deviceAuth.register(p, finalPin);
          if (r.error) { setMode("signin"); reset("pin"); return say(r.error, true); }
          await signedIn({ id: p, phone: p, name: name.trim() }, { device: true, isNew: true });
        }
        say("Account created");
        router.replace("/onboarding");
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "exists") { setMode("signin"); reset("pin"); say(e.message, true); }
      else fail(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const press = (k: string) => {
    if (busy) return;
    if (k === "del") { setPin((p) => p.slice(0, -1)); setErr(""); return; }
    const next = (pin + k).slice(0, 4);
    setPin(next);
    setErr("");
    if (next.length < 4) return;
    setTimeout(() => {
      if (mode === "signin") return submit(next);
      if (step === "pin") {
        const problem = pinProblem(next);
        if (problem) return fail(problem);
        setPin1(next); setPin(""); setStep("confirm");
        return;
      }
      if (next !== pin1) return fail("PINs don't match. Try again.");
      submit(next);
    }, 220);
  };

  // Typing on a physical keyboard works too.
  useEffect(() => {
    if (step === "phone") return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const title = step === "phone" ? (mode === "signin" ? "Welcome back" : "Join Shazia") : mode === "signin" ? "Enter your PIN" : step === "confirm" ? "Confirm your PIN" : "Create a 4-digit PIN";
  const sub = step === "phone"
    ? mode === "signin" ? "Sign in with your mobile number and PIN." : "Your mobile number and a PIN are all you need."
    : mode === "signin" ? `For +91 ${valid}` : step === "confirm" ? "Type the same PIN again." : "You'll use it every time you sign in. Avoid 1234.";
  const av = step === "phone" ? 184 : 112;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

  return (
    <main style={{ minHeight: "100dvh", background: "#FBEFE6", color: "#2B1420", display: "flex", flexDirection: "column", animation: "skIn 260ms var(--ease)" }}>
      <div style={{ padding: "calc(var(--safe-top) + 14px) 16px 0" }}>
        <button className="icon-btn" onClick={step === "phone" ? back : () => reset("phone")} aria-label="Back" style={{ border: "1px solid rgba(43,20,32,0.1)", background: "#FFFFFF", color: "#2B1420" }}>
          <Ms n="arrow_back" />
        </button>
      </div>
      <div style={{ flex: 1, padding: "0 24px calc(24px + var(--safe-bottom))", display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="shazia" style={{ alignSelf: "center", width: av, height: av, transition: "width 260ms var(--ease),height 260ms var(--ease)", background: "#FBEFE6 url(/shazia-greeting.gif) 9% 54% / 275% auto no-repeat", boxShadow: "0 0 0 6px #FFFFFF,0 14px 34px rgba(120,40,70,0.18)" }} />
        <div className="stack gap6" style={{ textAlign: "center" }}>
          <h1 className="serif" style={{ margin: 0, fontSize: 30, lineHeight: 1.1 }}>{title}</h1>
          <span style={{ fontSize: 15, lineHeight: 1.5, color: "#5E4350" }}>{sub}</span>
        </div>

        {step === "phone" ? (
          <>
            <div className="seg" style={{ background: "rgba(43,20,32,0.06)" }} role="group" aria-label="Sign in or create account">
              {(["signin", "create"] as Mode[]).map((m) => (
                <button key={m} aria-pressed={mode === m} onClick={() => { setMode(m); reset(); }} style={mode === m ? { background: "#FFFFFF", color: "#2B1420" } : { color: "#5E4350" }}>
                  {m === "signin" ? "Sign In" : "Create Account"}
                </button>
              ))}
            </div>
            <form className="stack gap12" onSubmit={(e) => { e.preventDefault(); phoneNext(); }}>
              <label style={{ height: 56, display: "flex", alignItems: "center", gap: 10, padding: "0 16px", borderRadius: 18, background: "#FFFFFF", border: `1.5px solid ${valid ? "#D91E63" : "rgba(43,20,32,0.16)"}` }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: "#5E4350" }}>+91</span>
                <span style={{ width: 1, height: 24, background: "rgba(43,20,32,0.14)" }} />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="Mobile number" aria-label="Mobile number" autoFocus
                  style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "#2B1420", fontSize: 17, fontWeight: 600, letterSpacing: "0.04em" }}
                />
              </label>
              {mode === "create" ? (
                <label style={{ height: 52, display: "flex", alignItems: "center", gap: 10, padding: "0 16px", borderRadius: 18, background: "#FFFFFF", border: "1.5px solid rgba(43,20,32,0.16)" }}>
                  <Ms n="badge" style={{ color: "#86677A", fontSize: 20 }} />
                  <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Your first name (optional)" aria-label="Your first name" autoComplete="given-name"
                    style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "#2B1420", fontSize: 16, fontWeight: 600 }} />
                </label>
              ) : null}
              <button type="submit" className="btn btn-primary" style={{ background: "#D91E63", opacity: valid ? 1 : 0.45 }}>Continue</button>
              {account?.kind !== "guest" ? (
                <button type="button" className="btn btn-text" style={{ height: 44, color: "#C2185B" }} onClick={async () => { await startGuest(); router.replace("/"); }}>
                  Continue as Guest
                </button>
              ) : (
                <span style={{ fontSize: 13, color: "#5E4350", textAlign: "center", lineHeight: 1.5 }}>
                  {mode === "create" ? "Your guest pantry and favourites will move into your new account." : "Signing in switches to your saved kitchen."}
                </span>
              )}
            </form>
          </>
        ) : (
          <div className="stack gap14" style={{ alignItems: "center" }}>
            <div className="row" style={{ gap: 16, transform: `translateX(${shake}px)`, transition: "transform 80ms" }} aria-label={`${pin.length} of 4 digits entered`}>
              {[0, 1, 2, 3].map((i) => <span key={i} className={`pin-dot${err ? " err" : i < pin.length ? " on" : ""}`} />)}
            </div>
            <span role="alert" style={{ minHeight: 18, fontSize: 13, fontWeight: 700, color: err ? "#B42318" : "#86677A", textAlign: "center" }}>
              {busy ? "Checking…" : err || (step === "confirm" ? "Almost there" : "")}
            </span>
            <div className="keypad">
              {keys.map((k, i) => (
                <button key={i} className={k === "" || k === "del" ? "ghost" : ""} onClick={() => k && press(k)} aria-label={k === "del" ? "Delete" : k || undefined} disabled={!k} style={{ opacity: k === "" ? 0 : 1 }}>
                  {k === "del" ? <Ms n="backspace" size={24} /> : k}
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: 18 }}>
              <button className="btn btn-text" style={{ color: "#C2185B" }} onClick={() => reset("phone")}>Change Number</button>
              {mode === "signin" ? <button className="btn btn-text" style={{ color: "#5E4350" }} onClick={() => setForgot(true)}>Forgot PIN?</button> : null}
            </div>
          </div>
        )}
        <span style={{ marginTop: "auto", fontSize: 11, lineHeight: 1.5, color: "#86677A", textAlign: "center" }}>By continuing you agree to the Terms and Privacy Policy.</span>
      </div>

      {forgot ? (
        <Sheet onClose={() => setForgot(false)} label="Forgot PIN">
          <div className="stack gap6">
            <span className="serif" style={{ fontSize: 26, lineHeight: 1.1 }}>Forgot your PIN?</span>
            {backend ? (
              <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
                For your safety, PINs can only be reset by our support team after they confirm the number is yours.
                {SUPPORT ? <> Contact <b>{SUPPORT}</b> from +91 {valid}.</> : " Please contact the person who runs this app."}
              </span>
            ) : (
              <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
                Your account lives only on this device, so there&apos;s nobody who can check it&apos;s you. You can start fresh with a new PIN, but the pantry and favourites saved under +91 {valid} on this device will be cleared.
              </span>
            )}
          </div>
          {backend ? (
            <button className="btn btn-primary" onClick={() => setForgot(false)}>Okay</button>
          ) : (
            <div className="row gap10">
              <button className="btn btn-secondary grow" onClick={() => setForgot(false)}>Keep Trying</button>
              <button className="btn btn-primary grow" onClick={() => { deviceAuth.reset(valid!); setForgot(false); setMode("create"); reset("pin"); say(`Set a new PIN for +91 ${valid}`); }}>
                Start Fresh
              </button>
            </div>
          )}
        </Sheet>
      ) : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
