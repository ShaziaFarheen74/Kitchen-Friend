"use client";
import { useEffect, useRef, useState } from "react";
import { Ms, OriginBadge, Photo } from "@/components/ui";
import { toImage } from "@/lib/library/convert";
import { COURSES, COURSE_LABEL, REGIONS, TAGS, TAG_LABEL, type LibraryCard, type LibraryRecipe } from "@/lib/library/types";
import { studio } from "./api";
import { emptyDraft, fromRecipe, newRow, newStep, toInput, type Draft } from "./draft";

/*
 * Add or edit one recipe. The server checks everything again (same rules as bulk import), so
 * the form only gathers the fields and shows what the server says is wrong.
 */

const STATUS_LABEL: Record<string, string> = { draft: "Draft", pending_review: "Awaiting review", published: "Published", unpublished: "Unpublished", rejected: "Rejected" };
const LICENCES = ["Own work", "Used with permission", "CC0", "CC BY 4.0", "CC BY-SA 4.0", "Public domain"];

export function Editor({ id, onClose, onSaved }: { id: string | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const [recipe, setRecipe] = useState<LibraryRecipe | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [dups, setDups] = useState<LibraryCard[]>([]);
  const [preview, setPreview] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const wanted = useRef<"draft" | "published">("draft");

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    studio<{ recipe: LibraryRecipe; duplicates: LibraryCard[] }>(`/api/studio/recipes/${encodeURIComponent(id)}`).then((res) => {
      setLoading(false);
      if (!res.ok) return setError(res.error);
      setRecipe(res.data.recipe);
      setDraft(fromRecipe(res.data.recipe));
      setDups(res.data.duplicates);
    });
  }, [id]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const toggle = (k: "courses" | "tags", v: string) => setDraft((d) => ({ ...d, [k]: d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v] }));
  const fail = (res: { error: string; data: unknown }) => {
    const extra = res.data as { problems?: string[]; duplicates?: LibraryCard[] };
    setError(res.error);
    setProblems(extra.problems ?? []);
    if (extra.duplicates) setDups(extra.duplicates);
    top.current?.scrollIntoView({ behavior: "smooth" });
  };

  const checkDuplicates = async () => {
    if (draft.name.trim().length < 2) return;
    const res = await studio<{ duplicates: LibraryCard[] }>("/api/studio/duplicates", { json: { id: recipe?.id, name: draft.name.trim(), altNames: draft.altNames.split(/[,\n]/).map((s) => s.trim()).filter((s) => s.length >= 2).slice(0, 10) } });
    if (res.ok) setDups(res.data.duplicates);
  };

  const save = async (status: "draft" | "published" | null, allowDuplicate = false) => {
    if (status) wanted.current = status;
    setBusy("save");
    setError(null);
    setProblems([]);
    const res = recipe
      ? await studio<{ recipe: LibraryRecipe }>(`/api/studio/recipes/${encodeURIComponent(recipe.id)}`, { method: "PATCH", json: { recipe: toInput(draft), allowDuplicate } })
      : await studio<{ recipe: LibraryRecipe }>("/api/studio/recipes", { json: { recipe: toInput(draft), status, allowDuplicate } });
    setBusy(null);
    if (!res.ok) return fail(res);
    setRecipe(res.data.recipe);
    setDraft(fromRecipe(res.data.recipe));
    onSaved(recipe ? "Changes saved" : status === "published" ? "Published. It is searchable now." : "Saved as a draft");
  };

  const review = async (action: "approve" | "reject" | "publish" | "unpublish") => {
    if (!recipe) return;
    const note = action === "reject" ? prompt("Why is it rejected? (optional, for your own records)") : null;
    if (action === "reject" && note === null) return;
    setBusy(action);
    setError(null);
    const res = await studio<{ recipe: LibraryRecipe }>(`/api/studio/recipes/${encodeURIComponent(recipe.id)}`, { method: "PATCH", json: { action, note } });
    setBusy(null);
    if (!res.ok) return fail(res);
    setRecipe(res.data.recipe);
    onSaved({ approve: "Approved and published", reject: "Rejected", publish: "Published", unpublish: "Unpublished" }[action]);
  };

  if (loading) return <div className="skel" style={{ height: 240 }} />;
  const dirty = recipe ? JSON.stringify(fromRecipe(recipe)) !== JSON.stringify(draft) : true;

  return (
    <div className="stack gap16" ref={top}>
      <div className="row gap10">
        <button className="icon-btn" onClick={onClose} aria-label="Back to the list"><Ms n="arrow_back" /></button>
        <span className="serif grow" style={{ fontSize: 24, lineHeight: 1.1 }}>{recipe ? recipe.name : "New recipe"}</span>
        <button className="chip md plain" aria-pressed={preview} onClick={() => setPreview(!preview)}><Ms n="visibility" />Preview</button>
      </div>

      {recipe ? (
        <div className="card stack gap10" style={{ padding: 14 }}>
          <div className="row wrap gap8">
            <span className="pill">{STATUS_LABEL[recipe.status]}</span>
            <OriginBadge origin={recipe.origin} status={recipe.status} curated />
            <span className="faint" style={{ fontSize: 12 }}>id: {recipe.id}</span>
          </div>
          {recipe.origin === "ai" ? (
            <span className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>
              Someone searched for “{recipe.requestedQuery}”. Written by {recipe.aiModel ?? "an AI model"} from the sources listed below. Check the quantities, timings and sources before approving.
            </span>
          ) : null}
          {recipe.reviewNote ? <span className="muted" style={{ fontSize: 13 }}>Review note: {recipe.reviewNote}</span> : null}
          <div className="row wrap gap8">
            {recipe.status === "pending_review" ? (
              <>
                <button className="btn btn-primary" style={{ height: 44 }} disabled={!!busy || dirty} onClick={() => review("approve")}><Ms n="check" />Approve &amp; Publish</button>
                <button className="btn btn-secondary" style={{ height: 44 }} disabled={!!busy} onClick={() => review("reject")}><Ms n="close" />Reject</button>
              </>
            ) : null}
            {["draft", "unpublished", "rejected"].includes(recipe.status) ? <button className="btn btn-primary" style={{ height: 44 }} disabled={!!busy || dirty} onClick={() => review("publish")}><Ms n="publish" />Publish</button> : null}
            {recipe.status === "published" ? <button className="btn btn-secondary" style={{ height: 44 }} disabled={!!busy} onClick={() => review("unpublish")}><Ms n="visibility_off" />Unpublish</button> : null}
            {recipe.status === "published" || recipe.status === "pending_review" ? <a className="btn btn-text" href={`/recipe/${encodeURIComponent(recipe.id)}`} target="_blank" rel="noreferrer">Open in the app</a> : null}
          </div>
          {dirty && recipe.status !== "published" ? <span className="faint" style={{ fontSize: 12 }}>Save your changes before publishing.</span> : null}
        </div>
      ) : null}

      {error ? (
        <div className="note stack" style={{ background: "var(--heatTint)", gap: 6, flexDirection: "column" }} role="alert">
          <span style={{ fontWeight: 700 }}>{error}</span>
          {problems.map((p) => <span key={p}>• {p}</span>)}
        </div>
      ) : null}
      {dups.length ? (
        <div className="note stack" style={{ background: "var(--saffronTint)", color: "var(--saffronInk)", gap: 6, flexDirection: "column" }}>
          <span style={{ fontWeight: 700 }}>Possible duplicate{dups.length > 1 ? "s" : ""} already in the library</span>
          {dups.map((d) => <span key={d.id}>• {d.name} ({STATUS_LABEL[d.status]}{d.state ? `, ${d.state}` : ""})</span>)}
          {error && !problems.length ? <button className="btn btn-secondary" style={{ height: 40, alignSelf: "flex-start" }} disabled={!!busy} onClick={() => save(recipe ? null : wanted.current, true)}>It is a different dish: save anyway</button> : null}
        </div>
      ) : null}

      {preview ? <Preview d={draft} recipe={recipe} /> : (
        <>
          <Section title="The dish">
            <Field label="Name"><input className="sinput" value={draft.name} maxLength={80} onChange={(e) => set("name", e.target.value)} onBlur={checkDuplicates} placeholder="Bisi Bele Bath" /></Field>
            <Field label="Other names and spellings" hint="Comma separated. Regional names and common spellings, so search finds it."><input className="sinput" value={draft.altNames} onChange={(e) => set("altNames", e.target.value)} onBlur={checkDuplicates} placeholder="Bisibelebath, Bisi Bele Huli Anna" /></Field>
            <Field label="Short description"><textarea className="sinput" rows={2} maxLength={320} value={draft.description} onChange={(e) => set("description", e.target.value)} /></Field>
            <div className="grid2">
              <Field label="Region"><select className="sinput" value={draft.region} onChange={(e) => set("region", e.target.value)}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
              <Field label="State"><input className="sinput" value={draft.state} maxLength={40} onChange={(e) => set("state", e.target.value)} placeholder="Karnataka" /></Field>
              <Field label="Cuisine"><input className="sinput" value={draft.cuisine} maxLength={40} onChange={(e) => set("cuisine", e.target.value)} placeholder="Udupi" /></Field>
              <Field label="Diet"><select className="sinput" value={draft.diet} onChange={(e) => set("diet", e.target.value)}><option value="veg">Vegetarian</option><option value="egg">Contains egg</option><option value="nonveg">Non-veg</option></select></Field>
            </div>
            <Field label="Meal type">
              <div className="row wrap gap6">{COURSES.map((c) => <button type="button" key={c} className="chip sm plain" aria-pressed={draft.courses.includes(c)} onClick={() => toggle("courses", c)}>{COURSE_LABEL[c]}</button>)}</div>
            </Field>
            <Field label="Categories">
              <div className="row wrap gap6">{TAGS.map((t) => <button type="button" key={t} className="chip sm plain" aria-pressed={draft.tags.includes(t)} onClick={() => toggle("tags", t)}>{TAG_LABEL[t]}</button>)}</div>
            </Field>
            <div className="grid2">
              <Field label="Prep (minutes)"><input className="sinput" inputMode="numeric" value={draft.prepMin} onChange={(e) => set("prepMin", e.target.value)} /></Field>
              <Field label="Cook (minutes)"><input className="sinput" inputMode="numeric" value={draft.cookMin} onChange={(e) => set("cookMin", e.target.value)} /></Field>
              <Field label="Serves"><input className="sinput" inputMode="numeric" value={draft.servings} onChange={(e) => set("servings", e.target.value)} /></Field>
              <Field label="Level"><select className="sinput" value={draft.difficulty} onChange={(e) => set("difficulty", e.target.value)}><option>Easy</option><option>Medium</option><option>Advanced</option></select></Field>
            </div>
          </Section>

          <Section title="Ingredients" hint="At least three. Leave the amount empty for “to taste”.">
            {draft.ingredients.map((ing, n) => (
              <div key={n} className="stack gap6" style={{ paddingBottom: 8, borderBottom: "1px solid var(--line)" }}>
                <div className="row gap6">
                  <input className="sinput grow" aria-label={`Ingredient ${n + 1}`} value={ing.name} placeholder="Ingredient" onChange={(e) => set("ingredients", draft.ingredients.map((x, i) => (i === n ? { ...x, name: e.target.value } : x)))} />
                  <input className="sinput" style={{ width: 64 }} aria-label="Amount" inputMode="decimal" value={ing.qty} placeholder="Amt" onChange={(e) => set("ingredients", draft.ingredients.map((x, i) => (i === n ? { ...x, qty: e.target.value } : x)))} />
                  <input className="sinput" style={{ width: 64 }} aria-label="Unit" value={ing.unit} placeholder="Unit" maxLength={12} onChange={(e) => set("ingredients", draft.ingredients.map((x, i) => (i === n ? { ...x, unit: e.target.value } : x)))} />
                  <button type="button" className="icon-btn" style={{ width: 40, height: 40 }} aria-label={`Remove ingredient ${n + 1}`} onClick={() => set("ingredients", draft.ingredients.filter((_, i) => i !== n))}><Ms n="delete" size={20} /></button>
                </div>
                <input className="sinput" aria-label="Note" value={ing.note} placeholder="Note (optional), e.g. finely chopped" maxLength={80} onChange={(e) => set("ingredients", draft.ingredients.map((x, i) => (i === n ? { ...x, note: e.target.value } : x)))} />
              </div>
            ))}
            <button type="button" className="btn btn-tint t-brand" style={{ alignSelf: "flex-start" }} onClick={() => set("ingredients", [...draft.ingredients, newRow()])}><Ms n="add" />Add Ingredient</button>
          </Section>

          <Section title="Method" hint="At least three steps. One clear action per step.">
            {draft.steps.map((st, n) => (
              <div key={n} className="stack gap6" style={{ paddingBottom: 8, borderBottom: "1px solid var(--line)" }}>
                <div className="row gap6" style={{ alignItems: "flex-start" }}>
                  <span className="pill" style={{ height: 28, padding: "0 10px", marginTop: 8 }}>{n + 1}</span>
                  <textarea className="sinput grow" rows={3} aria-label={`Step ${n + 1}`} value={st.text} maxLength={420} onChange={(e) => set("steps", draft.steps.map((x, i) => (i === n ? { ...x, text: e.target.value } : x)))} />
                  <button type="button" className="icon-btn" style={{ width: 40, height: 40 }} aria-label={`Remove step ${n + 1}`} onClick={() => set("steps", draft.steps.filter((_, i) => i !== n))}><Ms n="delete" size={20} /></button>
                </div>
                <div className="row gap6">
                  <input className="sinput" style={{ width: 110 }} aria-label="Timer in minutes" inputMode="decimal" value={st.timerMin} placeholder="Timer (min)" onChange={(e) => set("steps", draft.steps.map((x, i) => (i === n ? { ...x, timerMin: e.target.value } : x)))} />
                  <input className="sinput grow" aria-label="Ingredients used" value={st.uses} placeholder="Uses (comma separated)" onChange={(e) => set("steps", draft.steps.map((x, i) => (i === n ? { ...x, uses: e.target.value } : x)))} />
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-tint t-brand" style={{ alignSelf: "flex-start" }} onClick={() => set("steps", [...draft.steps, newStep()])}><Ms n="add" />Add Step</button>
          </Section>

          <Section title="Extras">
            <Field label="Equipment" hint="Comma separated"><input className="sinput" value={draft.equipment} onChange={(e) => set("equipment", e.target.value)} placeholder="Pressure cooker, Kadai" /></Field>
            <Field label="Tips" hint="One per line"><textarea className="sinput" rows={3} value={draft.tips} onChange={(e) => set("tips", e.target.value)} /></Field>
            <Field label="Nutrition per serving (estimate)" hint="Leave all four empty if unknown">
              <div className="row gap6">
                {(["kcal", "protein", "carbs", "fat"] as const).map((k) => <input key={k} className="sinput" style={{ minWidth: 0, flex: 1 }} inputMode="numeric" aria-label={k} placeholder={k === "kcal" ? "kcal" : `${k} g`} value={draft[k]} onChange={(e) => set(k, e.target.value)} />)}
              </div>
            </Field>
            <Field label="Sources" hint="One per line: Title | https://link. Where the recipe was learned or checked."><textarea className="sinput" rows={3} value={draft.sources} onChange={(e) => set("sources", e.target.value)} placeholder="Grandmother's notebook | https://example.com/page" /></Field>
            <Field label="Photo search words" hint="Used when looking for an openly licensed photograph"><input className="sinput" value={draft.photoQuery} maxLength={80} onChange={(e) => set("photoQuery", e.target.value)} /></Field>
          </Section>
        </>
      )}

      {recipe && !preview && recipe.sources.length ? (
        <Section title="Review the sources">
          {recipe.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="row gap8" style={{ fontSize: 14, fontWeight: 600, color: "var(--brandInk)", wordBreak: "break-word" }}><Ms n="open_in_new" size={17} />{s.title}</a>)}
        </Section>
      ) : null}

      {recipe && !preview ? <PhotoPanel recipe={recipe} onChange={(r, msg) => { setRecipe(r); onSaved(msg); }} /> : null}

      <div className="row wrap gap8" style={{ position: "sticky", bottom: 12, padding: 10, borderRadius: 20, background: "var(--surface)", border: "1px solid var(--line)", boxShadow: "var(--shadow)" }}>
        {recipe ? (
          <button className="btn btn-primary grow" disabled={!!busy || !dirty} onClick={() => save(null)}>{busy === "save" ? <span className="spinner" style={{ width: 18, height: 18 }} /> : <Ms n="save" />}{dirty ? "Save Changes" : "Saved"}</button>
        ) : (
          <>
            <button className="btn btn-secondary grow" disabled={!!busy} onClick={() => save("draft")}>Save as Draft</button>
            <button className="btn btn-primary grow" disabled={!!busy} onClick={() => save("published")}>{busy === "save" ? <span className="spinner" style={{ width: 18, height: 18 }} /> : <Ms n="publish" />}Publish</button>
          </>
        )}
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card stack gap12" style={{ padding: 14 }}>
      <div className="stack" style={{ gap: 2 }}>
        <span className="h-section" style={{ fontSize: 19 }}>{title}</span>
        {hint ? <span className="faint" style={{ fontSize: 12 }}>{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="stack" style={{ gap: 5, minWidth: 0 }}>
      <span style={{ fontSize: 12, fontWeight: 800, color: "var(--ink2)" }}>{label}</span>
      {children}
      {hint ? <span className="faint" style={{ fontSize: 11.5, lineHeight: 1.4 }}>{hint}</span> : null}
    </label>
  );
}

/** How the recipe will read in the app, from what is in the form right now. */
function Preview({ d, recipe }: { d: Draft; recipe: LibraryRecipe | null }) {
  const input = toInput(d) as { ingredients: { name: string; qty: number | null; unit: string; note?: string }[]; steps: { text: string; timerSec: number }[]; tips: string[]; altNames: string[] };
  return (
    <div className="card stack gap12" style={{ padding: 14 }}>
      <div style={{ height: 180, borderRadius: 18, overflow: "hidden" }}><Photo k="stove" img={toImage(recipe?.image ?? null)} w={700} alt="" /></div>
      <span className="overline" style={{ color: "var(--brandInk)" }}>{(d.state || d.region).toUpperCase()} · {d.diet === "veg" ? "VEGETARIAN" : d.diet === "egg" ? "CONTAINS EGG" : "NON-VEG"}</span>
      <span className="serif" style={{ fontSize: 28, lineHeight: 1.05 }}>{d.name || "Untitled recipe"}</span>
      {input.altNames.length ? <span className="muted" style={{ fontSize: 13 }}>Also called {input.altNames.join(", ")}</span> : null}
      {d.description ? <span style={{ fontSize: 14, lineHeight: 1.5 }}>{d.description}</span> : null}
      <span className="faint" style={{ fontSize: 13, fontWeight: 700 }}>Prep {d.prepMin || "?"} min · Cook {d.cookMin || "?"} min · Serves {d.servings || "?"} · {d.difficulty}</span>
      <span className="h-section" style={{ fontSize: 18 }}>Ingredients</span>
      {input.ingredients.map((i, n) => <span key={n} style={{ fontSize: 14 }}>{i.qty ?? ""} {i.unit} {i.name}{i.qty == null ? ", to taste" : ""}{i.note ? ` (${i.note})` : ""}</span>)}
      <span className="h-section" style={{ fontSize: 18 }}>Method</span>
      {input.steps.map((s, n) => <span key={n} style={{ fontSize: 14, lineHeight: 1.5 }}><b>{n + 1}.</b> {s.text}{s.timerSec ? ` (${Math.round(s.timerSec / 60)} min timer)` : ""}</span>)}
      {input.tips.length ? <><span className="h-section" style={{ fontSize: 18 }}>Tips</span>{input.tips.map((t) => <span key={t} style={{ fontSize: 14 }}>{t}</span>)}</> : null}
    </div>
  );
}

/** The recipe's photograph: upload our own, find an openly licensed one, or remove it. Always with its credit. */
function PhotoPanel({ recipe, onChange }: { recipe: LibraryRecipe; onChange: (r: LibraryRecipe, msg: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [creator, setCreator] = useState("");
  const [license, setLicense] = useState(LICENCES[0]);
  const [sourceUrl, setSourceUrl] = useState("");
  const url = `/api/studio/recipes/${encodeURIComponent(recipe.id)}/photo`;
  const run = async (what: string, call: () => ReturnType<typeof studio<{ recipe: LibraryRecipe }>>, done: string) => {
    setBusy(what);
    setError(null);
    const res = await call();
    setBusy(null);
    if (!res.ok) return setError(res.error);
    setFile(null);
    onChange(res.data.recipe, done);
  };
  const upload = () => {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    form.set("creator", creator);
    form.set("license", license);
    form.set("sourceUrl", sourceUrl);
    void run("upload", () => studio(url, { form }), "Photo saved");
  };
  const img = recipe.image;
  return (
    <Section title="Photograph" hint="Only photos we may use: our own, ones we have permission for, or openly licensed ones (CC0, CC BY, CC BY-SA).">
      {img ? (
        <div className="row gap12" style={{ alignItems: "flex-start" }}>
          <div style={{ width: 110, height: 110, flexShrink: 0 }}><Photo k="stove" img={toImage(img)} w={300} radius={16} credit={false} alt="" /></div>
          <div className="stack gap4" style={{ minWidth: 0, fontSize: 13, lineHeight: 1.45 }}>
            <span style={{ fontWeight: 700 }}>{img.attribution}</span>
            <span className="muted">Source: {img.source}{img.sourceUrl ? <> · <a href={img.sourceUrl} target="_blank" rel="noreferrer" style={{ color: "var(--brandInk)" }}>page</a></> : null}</span>
            <span className="muted">Licence: {img.license || "not recorded"} · {img.storagePath ? "Stored in our own storage" : "Loaded from the source"}</span>
            <button className="btn btn-text" style={{ alignSelf: "flex-start", padding: 0 }} disabled={!!busy} onClick={() => confirm("Remove this photo? The recipe will show the default picture.") && run("remove", () => studio(url, { method: "DELETE" }), "Photo removed")}>Remove Photo</button>
          </div>
        </div>
      ) : <span className="muted" style={{ fontSize: 13 }}>No photograph yet. The app shows a default kitchen picture.</span>}
      <button className="btn btn-secondary" style={{ height: 46 }} disabled={!!busy} onClick={() => run("find", () => studio(url, { json: { find: true } }), "Licensed photo added")}>
        {busy === "find" ? <span className="spinner" style={{ width: 18, height: 18 }} /> : <Ms n="image_search" />}Find an Openly Licensed Photo
      </button>
      <div className="stack gap8" style={{ paddingTop: 8, borderTop: "1px solid var(--line)" }}>
        <span style={{ fontSize: 13, fontWeight: 800 }}>{img ? "Replace with an upload" : "Upload a photo"}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Photo file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <div className="grid2">
          <Field label="Who took it"><input className="sinput" value={creator} maxLength={80} onChange={(e) => setCreator(e.target.value)} placeholder="Shazia Farheen" /></Field>
          <Field label="Terms"><select className="sinput" value={license} onChange={(e) => setLicense(e.target.value)}>{LICENCES.map((l) => <option key={l}>{l}</option>)}</select></Field>
        </div>
        <Field label="Where it came from (optional link)"><input className="sinput" value={sourceUrl} maxLength={300} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://" /></Field>
        <button className="btn btn-primary" style={{ height: 46 }} disabled={!!busy || !file || !creator.trim()} onClick={upload}>{busy === "upload" ? <span className="spinner" style={{ width: 18, height: 18 }} /> : <Ms n="upload" />}Upload Photo</button>
      </div>
      {error ? <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: "var(--heat)" }}>{error}</span> : null}
    </Section>
  );
}
