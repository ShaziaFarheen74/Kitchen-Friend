"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Browser speech-to-text (Web Speech API). Works in Chrome/Edge on Android and desktop,
   and Safari on iOS. Free and on-device/browser-provided: no audio is sent to our server. */

type Rec = {
  lang: string; interimResults: boolean; continuous: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function makeRec(): Rec | null {
  if (typeof window === "undefined") return null;
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  return C ? new C() : null;
}

export function speechSupported() {
  if (typeof window === "undefined") return false;
  return "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
}

export function useSpeech(onFinal?: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const finalCb = useRef(onFinal);
  finalCb.current = onFinal;

  const start = useCallback(() => {
    rec.current?.abort();
    const r = makeRec();
    if (!r) { setError("unsupported"); return; }
    rec.current = r;
    r.lang = "en-IN";
    r.interimResults = true;
    r.continuous = false;
    let latest = "";
    r.onresult = (e) => {
      latest = Array.from(e.results).map((x) => x[0].transcript).join(" ");
      setText(latest);
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Microphone permission was blocked. Allow it in your browser settings, or type instead." : e.error === "no-speech" ? "I didn't catch anything. Try again a little closer." : "Voice input stopped. Please try again or type instead.");
    r.onend = () => {
      setListening(false);
      if (latest.trim()) finalCb.current?.(latest.trim());
    };
    setText("");
    setError(null);
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);
  useEffect(() => () => { rec.current?.abort(); }, []);

  return { listening, text, error, start, stop, setText };
}
