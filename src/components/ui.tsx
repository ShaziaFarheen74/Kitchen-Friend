"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { photo } from "@/lib/data/photos";
import type { Diet, RecipeImage } from "@/lib/types";

/** Material Symbols icon. */
export function Ms({ n, fill, size, style, className }: { n: string; fill?: boolean; size?: number; style?: React.CSSProperties; className?: string }) {
  return (
    <span className={`ms${fill ? " fill" : ""}${className ? " " + className : ""}`} style={{ ...(size ? { fontSize: size } : null), ...style }} aria-hidden>
      {n}
    </span>
  );
}

/** Back that falls back to Home when the screen was opened directly. */
export function useBack(fallback = "/") {
  const router = useRouter();
  return () => {
    if (navHistory.depth > 1) router.back();
    else router.replace(fallback);
  };
}

/** How many in-app screens deep we are (updated by AppShell on every route change). */
export const navHistory = { depth: 0, last: "" };

export function TopBar({ title, sub, onBack, right, backIcon = "arrow_back", backLabel = "Back" }: {
  title: ReactNode; sub?: ReactNode; onBack?: () => void; right?: ReactNode; backIcon?: string; backLabel?: string;
}) {
  const back = useBack();
  return (
    <div className="topbar">
      <button className="icon-btn" onClick={onBack ?? back} aria-label={backLabel}>
        <Ms n={backIcon} />
      </button>
      <div className="titles">
        <span className="t">{title}</span>
        {sub ? <span className="s">{sub}</span> : null}
      </div>
      {right}
    </div>
  );
}

/**
 * Food photo with a credit, and a soft fallback if the image can't load.
 * `img` is the recipe's own photograph (openly licensed, or uploaded in Recipe Studio); it is
 * tried first, then its second address, then the default picture `k`, then an icon.
 */
export function Photo({ k, img, w = 800, radius, alt = "", credit = true, style }: { k: string | null | undefined; img?: RecipeImage | null; w?: number; radius?: number; alt?: string; credit?: boolean | "text"; style?: React.CSSProperties }) {
  const lib = photo(k, w);
  const options = [
    ...(img ? [{ src: img.src, credit: img.credit, href: img.href }] : []),
    ...(img?.thumb ? [{ src: img.thumb, credit: img.credit, href: img.href }] : []),
    ...(lib ? [lib] : []),
  ];
  const [bad, setBad] = useState<{ key: string; n: number }>({ key: "", n: 0 });
  const key = `${img?.src ?? ""}|${k ?? ""}`;
  const skip = bad.key === key ? bad.n : 0;
  const p = options[skip];
  return (
    <div className="photo" style={{ borderRadius: radius, ...style }}>
      {p ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={p.src} src={p.src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad({ key, n: skip + 1 })} />
          {credit === "text" ? (
            <span className="credit">{p.credit}</span>
          ) : credit ? (
            <a className="credit" href={p.href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
              {p.credit}
            </a>
          ) : null}
        </>
      ) : (
        <div className="fallback">
          <Ms n="restaurant" />
        </div>
      )}
    </div>
  );
}

export function DietMark({ diet, style }: { diet: Diet; style?: React.CSSProperties }) {
  return <span className={`diet ${diet}`} style={style} role="img" aria-label={diet === "veg" ? "Vegetarian" : diet === "egg" ? "Contains egg" : "Non-vegetarian"} />;
}

export function Shazia({ size = 32, style }: { size?: number; style?: React.CSSProperties }) {
  return <span className="shazia" style={{ width: size, height: size, ...style }} aria-hidden />;
}

export function Chip({ on, onClick, icon, children, size, plain }: { on: boolean; onClick: () => void; icon?: string | null; children: ReactNode; size?: "sm" | "md"; plain?: boolean }) {
  const ic = icon === undefined ? (on ? "check" : "add") : icon;
  return (
    <button className={`chip${size ? " " + size : ""}${plain || !ic ? " plain" : ""}`} aria-pressed={on} onClick={onClick}>
      {ic ? <Ms n={ic} /> : null}
      {children}
    </button>
  );
}

export function Seg<T extends string | number>({ options, value, onChange, size, r14, label }: {
  options: [T, ReactNode][]; value: T | null; onChange: (v: T) => void; size?: "sm" | "md"; r14?: boolean; label?: string;
}) {
  return (
    <div className={`seg${size ? " " + size : ""}${r14 ? " r14" : ""}`} role="group" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={String(k)} aria-pressed={value === k} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={label}>
      <button className="scrim" onClick={onClose} aria-label="Close" />
      <div className="sheet">
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}

export function DemoBadge({ show, children = "DEMO" }: { show: boolean; children?: ReactNode }) {
  return show ? <span className="badge-demo" title="Built-in answer: Shazia's AI helper isn't switched on">{children}</span> : null;
}

/**
 * Where a recipe comes from, so nobody mistakes an unreviewed AI recipe for a checked one:
 * the curated library, an AI discovery an admin approved, or an AI discovery still awaiting review.
 */
export function OriginBadge({ origin, status, curated = false }: { origin?: "curated" | "ai"; status?: string; curated?: boolean }) {
  if (origin === "ai" && status === "pending_review")
    return <span className="badge-origin review" title="Written by AI from researched recipes. Not yet checked by Shazia's team."><Ms n="hourglass_top" />AI · AWAITING REVIEW</span>;
  if (origin === "ai") return <span className="badge-origin ai" title="Written by AI from researched recipes, then checked and approved."><Ms n="auto_awesome" />AI-DISCOVERED</span>;
  if (curated && origin === "curated") return <span className="badge-origin lib" title="From the curated recipe library."><Ms n="menu_book" />RECIPE LIBRARY</span>;
  return null;
}

export function Overline({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return <span className="overline" style={style}>{children}</span>;
}

export function Stepper({ value, onDec, onInc, label }: { value: ReactNode; onDec: () => void; onInc: () => void; label: string }) {
  return (
    <div className="row" style={{ gap: 2, background: "var(--surface2)", borderRadius: 12, padding: 2 }}>
      <button className="step-btn" onClick={onDec} aria-label={`Less ${label}`}><Ms n="remove" size={18} /></button>
      <span style={{ minWidth: 54, textAlign: "center", fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{value}</span>
      <button className="step-btn" onClick={onInc} aria-label={`More ${label}`}><Ms n="add" size={18} /></button>
    </div>
  );
}

export function Dots() {
  return (
    <span className="row gap4" aria-label="Shazia is typing">
      {[0, 1, 2].map((i) => <span key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--ink3)", animation: `pulse 1s ${i * 0.15}s ease-in-out infinite` }} />)}
    </span>
  );
}

