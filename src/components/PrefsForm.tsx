"use client";
import { Chip, Ms, Overline, Seg } from "@/components/ui";
import { PREF_OPTIONS, SPICE_LEVELS } from "@/lib/data/content";
import type { Prefs } from "@/lib/types";

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** All cooking preferences. Shared by onboarding and Profile. */
export function PrefsForm({ value: P, onChange }: { value: Prefs; onChange: (p: Prefs) => void }) {
  const set = (patch: Partial<Prefs>) => onChange({ ...P, ...patch });
  return (
    <>
      <div className="stack gap8">
        <Overline>What do you eat?</Overline>
        <Seg size="sm" r14 label="Diet" value={P.diet} onChange={(diet) => set({ diet })} options={PREF_OPTIONS.diets.map((d) => [d, d] as [string, string])} />
      </div>
      <div className="stack gap8">
        <Overline>Favourite cuisines</Overline>
        <div className="row wrap gap8">{PREF_OPTIONS.cuisines.map((n) => <Chip key={n} on={P.cuisines.includes(n)} onClick={() => set({ cuisines: toggle(P.cuisines, n) })}>{n}</Chip>)}</div>
      </div>
      <div className="stack gap8">
        <Overline>Allergies or avoid</Overline>
        <div className="row wrap gap8">{PREF_OPTIONS.allergies.map((n) => <Chip key={n} on={P.allergies.includes(n)} onClick={() => set({ allergies: toggle(P.allergies, n) })}>{n}</Chip>)}</div>
        <span style={{ fontSize: 12, color: "var(--ink3)" }}>Shazia never suggests dishes with these.</span>
      </div>
      <div className="stack gap8">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <Overline>Spice tolerance</Overline>
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--heat)" }}>{SPICE_LEVELS[P.spice]}</span>
        </div>
        <div className="row" style={{ gap: 4, padding: 4, background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 16 }} role="radiogroup" aria-label="Spice tolerance">
          {SPICE_LEVELS.map((l, i) => (
            <button key={l} role="radio" aria-checked={P.spice === i} aria-label={`Spice: ${l}`} onClick={() => set({ spice: i })}
              style={{ flex: 1, height: 44, border: "none", borderRadius: 12, background: i <= P.spice ? "var(--heatTint)" : "transparent", color: i <= P.spice ? "var(--heat)" : "var(--line2)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "all 160ms" }}>
              <Ms n="local_fire_department" fill size={22} />
            </button>
          ))}
        </div>
      </div>
      <div className="stack gap8">
        <Overline>Cooking skill</Overline>
        <Seg size="md" r14 label="Cooking skill" value={P.skill} onChange={(skill) => set({ skill })} options={PREF_OPTIONS.skills.map((d) => [d, d] as [string, string])} />
      </div>
      <div className="card row" style={{ justifyContent: "space-between", padding: "8px 8px 8px 16px", borderRadius: 18 }}>
        <span className="stack">
          <span style={{ fontSize: 14, fontWeight: 700 }}>Cooking for</span>
          <span style={{ fontSize: 12, color: "var(--ink3)" }}>{P.household} {P.household === 1 ? "person" : "people"}</span>
        </span>
        <div className="row gap6">
          <button onClick={() => set({ household: Math.max(1, P.household - 1) })} aria-label="Fewer people" className="btn t-brand" style={{ width: 44, height: 40, borderRadius: 12, padding: 0 }}><Ms n="remove" /></button>
          <button onClick={() => set({ household: Math.min(12, P.household + 1) })} aria-label="More people" className="btn" style={{ width: 44, height: 40, borderRadius: 12, padding: 0, background: "var(--brand)", color: "#FFF" }}><Ms n="add" /></button>
        </div>
      </div>
      <div className="stack gap8">
        <Overline>Usual cooking time</Overline>
        <Seg size="sm" r14 label="Usual cooking time" value={P.ptime} onChange={(ptime) => set({ ptime })} options={PREF_OPTIONS.times.map((d) => [d, d] as [string, string])} />
      </div>
      <div className="stack gap8">
        <Overline>In your kitchen</Overline>
        <div className="row wrap gap8">{PREF_OPTIONS.equipment.map((n) => <Chip key={n} on={P.equipment.includes(n)} onClick={() => set({ equipment: toggle(P.equipment, n) })}>{n}</Chip>)}</div>
      </div>
    </>
  );
}
