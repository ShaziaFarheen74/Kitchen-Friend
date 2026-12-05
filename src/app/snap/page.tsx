"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DemoBadge, Ms, Photo, TopBar } from "@/components/ui";
import { fileToDataUrl, post, ApiError } from "@/lib/api";
import { useApp } from "@/lib/store";
import type { SnapItem } from "@/lib/types";

type Phase = "upload" | "scanning" | "review";

export default function Snap() {
  const router = useRouter();
  const addPantry = useApp((s) => s.addPantry);
  const runIdeas = useApp((s) => s.runIdeas);
  const say = useApp((s) => s.say);
  const [phase, setPhase] = useState<Phase>("upload");
  const [img, setImg] = useState<string | null>(null);
  const [items, setItems] = useState<SnapItem[]>([]);
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [demo, setDemo] = useState(false);
  const [scanY, setScanY] = useState(0);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (phase !== "scanning") return;
    const t0 = Date.now();
    const iv = setInterval(() => setScanY(Math.round((Date.now() - t0) / 12) % 100), 40);
    return () => clearInterval(iv);
  }, [phase]);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return say("Please choose a photo", true);
    try {
      const url = await fileToDataUrl(f);
      setImg(url);
      setPhase("scanning");
      const r = await post<{ items: SnapItem[]; note: string; demo?: boolean }>("/api/ai/snap", { image: url });
      setItems(r.items);
      setSel(Object.fromEntries(r.items.map((i) => [i.name, i.confidence >= 70])));
      setNote(r.note);
      setDemo(!!r.demo);
      setPhase("review");
    } catch (e) {
      setPhase("upload");
      say(e instanceof ApiError ? e.message : "Couldn't read that photo. Please try another.", true);
    }
  };

  const chosen = items.filter((i) => sel[i.name]);
  const confirm = () => {
    if (!chosen.length) return;
    addPantry(chosen.map((i) => ({ name: i.name, cat: i.cat })));
    say("Added to your kitchen");
    runIdeas({ mode: "pantry", timeMin: null }, { fresh: true });
    router.push("/ideas");
  };

  return (
    <main className="screen">
      <TopBar title="Snap your fridge" sub="Shazia spots ingredients, and you check them." right={<DemoBadge show={demo} />} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="screen-body" style={{ gap: 16 }}>
        {phase === "upload" ? (
          <>
            <div style={{ position: "relative", height: 340, flexShrink: 0, borderRadius: 28, overflow: "hidden", background: "var(--surface2)" }}>
              <Photo k="market" w={800} alt="An example of fresh vegetables" />
              <div style={{ position: "absolute", inset: 16, pointerEvents: "none", border: "2px dashed rgba(255,255,255,0.85)", borderRadius: 20 }} />
              <span style={{ position: "absolute", top: 28, left: 28, pointerEvents: "none", padding: "6px 12px", borderRadius: 9999, background: "rgba(255,255,255,0.92)", color: "#2B1420", fontSize: 12, fontWeight: 800 }}>Example photo</span>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 15, lineHeight: 1.5, textAlign: "center" }}>
              Point your camera at an open fridge or shelf. Shazia will list what she sees, and you can fix anything she gets wrong.
            </p>
            <button className="btn btn-primary" onClick={() => camera.current?.click()}><Ms n="photo_camera" size={22} />Take Photo</button>
            <button className="btn btn-secondary" onClick={() => gallery.current?.click()}><Ms n="photo_library" />Choose from Gallery</button>
          </>
        ) : null}

        {phase === "scanning" && img ? (
          <div className="stack gap16" style={{ alignItems: "center" }}>
            <div style={{ position: "relative", width: "100%", height: 400, flexShrink: 0, borderRadius: 28, overflow: "hidden", background: "var(--surface2)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt="Your photo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <div style={{ position: "absolute", left: 0, right: 0, top: `${scanY}%`, height: 3, background: "#FFB627", boxShadow: "0 0 24px 6px rgba(255,182,39,0.6)" }} />
            </div>
            <span className="serif" style={{ fontSize: 22 }}>Spotting ingredients…</span>
          </div>
        ) : null}

        {phase === "review" ? (
          <div className="stack gap14">
            <div className="row gap12">
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img} alt="" style={{ width: 76, height: 76, borderRadius: 18, objectFit: "cover", flexShrink: 0 }} />
              ) : null}
              <div className="stack" style={{ gap: 2 }}>
                <span className="serif" style={{ fontSize: 22, lineHeight: 1.15 }}>
                  {items.length ? `Shazia spotted ${items.length} ${items.length === 1 ? "item" : "items"}` : "Nothing to cook with here"}
                </span>
                <span className="muted" style={{ fontSize: 13 }}>{items.length ? "Untick anything that's wrong before adding." : "Try a clearer photo of your fridge or shelf."}</span>
              </div>
            </div>
            {note ? <div className="note t-saffron"><Ms n="info" />{note}</div> : null}
            {items.length ? (
              <div className="list">
                {items.map((i) => {
                  const on = !!sel[i.name];
                  const low = i.confidence < 70;
                  return (
                    <button key={i.name} className="link-row" onClick={() => setSel((s) => ({ ...s, [i.name]: !s[i.name] }))} role="checkbox" aria-checked={on}>
                      <Ms n={on ? "check_box" : "check_box_outline_blank"} fill size={24} style={{ color: on ? "var(--brand)" : "var(--ink3)" }} />
                      <span className="grow">{i.name}</span>
                      <span style={{ padding: "4px 10px", borderRadius: 9999, background: low ? "var(--heatTint)" : "var(--freshTint)", color: low ? "var(--heat)" : "var(--fresh)", fontSize: 11, fontWeight: 800 }}>
                        {low ? "Not sure, please check" : `${i.confidence}% sure`}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            <Link href="/pantry" className="btn" style={{ height: 48, borderRadius: 16, border: "1.5px dashed var(--line2)", background: "transparent", color: "var(--brandInk)", fontSize: 14, fontWeight: 700 }}>
              <Ms n="add" />Add Something She Missed
            </Link>
            <button className="btn btn-text" onClick={() => { setPhase("upload"); setItems([]); setImg(null); }}>Take Another Photo</button>
          </div>
        ) : null}
      </div>
      {phase === "review" && items.length ? (
        <div className="footer">
          <button className="btn btn-primary" onClick={confirm} disabled={!chosen.length}>
            <Ms n="auto_awesome" fill />
            Add {chosen.length} &amp; See Ideas
          </button>
        </div>
      ) : null}
    </main>
  );
}
