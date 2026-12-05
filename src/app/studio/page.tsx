"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Ms, OriginBadge, Shazia } from "@/components/ui";
import type { ImportReport } from "@/lib/library/service";
import type { LibraryRecipe } from "@/lib/library/types";
import { useApp } from "@/lib/store";
import { studio, studioKey } from "./api";
import { Editor } from "./Editor";

/*
 * Recipe Studio: where admins look after the recipe library. Review what the AI helper found,
 * add and edit recipes, manage photographs and their credits, import in bulk, watch AI use.
 * Every request is checked on the server; this screen only shows what the server allows.
 */

type Tab = "review" | "recipes" | "import" | "usage";
const STATUS_LABEL: Record<string, string> = { all: "All", published: "Published", pending_review: "Awaiting review", draft: "Drafts", unpublished: "Unpublished", rejected: "Rejected" };

export default function Studio() {
  const backend = useApp((s) => s.backend);
  const say = useApp((s) => s.say);
  const [access, setAccess] = useState<"checking" | "yes" | "no">("checking");
  const [key, setKey] = useState("");
  const [tab, setTab] = useState<Tab>("review");
  const [editing, setEditing] = useState<{ id: string | null } | null>(null);
  const [version, setVersion] = useState(0);

  const check = useCallback(async () => {
    setAccess("checking");
    const res = await studio<{ admin: boolean }>("/api/studio/me");
    setAccess(res.ok && res.data.admin ? "yes" : "no");
  }, []);
  useEffect(() => {
    void check();
  }, [check]);

  if (access === "checking") return <main className="page page-pad" style={{ display: "flex", justifyContent: "center", paddingTop: 120 }}><span className="spinner" style={{ width: 32, height: 32 }} aria-label="Checking access" /></main>;

  if (access === "no")
    return (
      <main className="page page-pad stack gap16" style={{ alignItems: "center", textAlign: "center", paddingTop: 80 }}>
        <Shazia size={72} />
        <h1 className="serif" style={{ margin: 0, fontSize: 28 }}>Recipe Studio</h1>
        {backend ? (
          <span className="muted" style={{ fontSize: 14, lineHeight: 1.5, maxWidth: 320 }}>This area is for the people who look after the recipe library. Sign in with an admin account to use it.</span>
        ) : (
          <form className="stack gap10" style={{ width: "100%", maxWidth: 320 }} onSubmit={(e) => { e.preventDefault(); studioKey.set(key.trim()); void check(); }}>
            <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>This copy of the app has no accounts, so Studio opens with the key set as STUDIO_LOCAL_KEY on the server.</span>
            <label className="input"><Ms n="key" /><input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Studio key" aria-label="Studio key" autoComplete="off" /></label>
            <button className="btn btn-primary" disabled={!key.trim()}>Open Studio</button>
          </form>
        )}
        <Link href="/profile" className="btn btn-text">Back</Link>
      </main>
    );

  return (
    <main className="page page-pad stack gap16" style={{ paddingTop: "calc(var(--safe-top) + 24px)", paddingBottom: 60 }}>
      {editing ? (
        <Editor key={editing.id ?? "new"} id={editing.id} onClose={() => { setEditing(null); setVersion((v) => v + 1); }} onSaved={(msg) => { say(msg); setVersion((v) => v + 1); }} />
      ) : (
        <>
          <div className="row gap10">
            <Link href="/profile" className="icon-btn" aria-label="Back"><Ms n="arrow_back" /></Link>
            <h1 className="serif grow" style={{ margin: 0, fontSize: 30 }}>Recipe Studio</h1>
            <button className="btn btn-primary" style={{ height: 44, padding: "0 14px" }} onClick={() => setEditing({ id: null })}><Ms n="add" />New</button>
          </div>
          <div className="hscroll bleed">
            {([["review", "Review"], ["recipes", "All recipes"], ["import", "Bulk import"], ["usage", "AI use"]] as [Tab, string][]).map(([k, label]) => (
              <button key={k} className="tabpill" aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>
            ))}
          </div>
          {tab === "review" ? <Recipes key={`r${version}`} fixedStatus="pending_review" onOpen={(id) => setEditing({ id })} onChanged={(msg) => { say(msg); setVersion((v) => v + 1); }} /> : null}
          {tab === "recipes" ? <Recipes key={`a${version}`} onOpen={(id) => setEditing({ id })} onChanged={(msg) => { say(msg); setVersion((v) => v + 1); }} /> : null}
          {tab === "import" ? <Import onDone={(msg) => { say(msg); setVersion((v) => v + 1); }} /> : null}
          {tab === "usage" ? <Usage /> : null}
        </>
      )}
    </main>
  );
}

/* ------------------------------------------------------------------ lists */

function Recipes({ fixedStatus, onOpen, onChanged }: { fixedStatus?: string; onOpen: (id: string) => void; onChanged: (msg: string) => void }) {
  const [status, setStatus] = useState(fixedStatus ?? "all");
  const [text, setText] = useState("");
  const [data, setData] = useState<{ items: LibraryRecipe[]; total: number; counts: Record<string, number> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ limit: "100" });
    if (status !== "all") p.set("status", status);
    if (text.trim()) p.set("text", text.trim());
    const res = await studio<{ items: LibraryRecipe[]; total: number; counts: Record<string, number> }>(`/api/studio/recipes?${p}`);
    if (!res.ok) return setError(res.error);
    setError(null);
    setData(res.data);
  }, [status, text]);
  useEffect(() => {
    const t = setTimeout(() => void load(), text ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, text]);

  const act = async (r: LibraryRecipe, action: "approve" | "reject") => {
    const note = action === "reject" ? prompt(`Reject “${r.name}”? Add a note for your records (optional).`) : null;
    if (action === "reject" && note === null) return;
    setBusy(r.id);
    const res = await studio(`/api/studio/recipes/${encodeURIComponent(r.id)}`, { method: "PATCH", json: { action, note } });
    setBusy(null);
    if (!res.ok) return setError(res.error);
    onChanged(action === "approve" ? `“${r.name}” is published` : `“${r.name}” was rejected`);
  };

  const total = data ? Object.entries(data.counts).filter(([k]) => !k.includes(":")).reduce((n, [, v]) => n + v, 0) : 0;
  return (
    <div className="stack gap12">
      {fixedStatus ? (
        <span className="muted" style={{ fontSize: 13.5, lineHeight: 1.5 }}>Recipes the AI helper wrote when someone searched for a dish the library did not have. People can already open them, labelled “awaiting review”. Approving makes one a normal library recipe.</span>
      ) : (
        <>
          <label className="input"><Ms n="search" /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Filter by name" aria-label="Filter by name" /></label>
          <div className="hscroll bleed">
            {Object.keys(STATUS_LABEL).map((s) => (
              <button key={s} className="chip md plain" aria-pressed={status === s} onClick={() => setStatus(s)}>{STATUS_LABEL[s]}{data ? ` · ${s === "all" ? total : data.counts[s] ?? 0}` : ""}</button>
            ))}
          </div>
        </>
      )}
      {error ? <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: "var(--heat)" }}>{error}</span> : null}
      {!data && !error ? <div className="skel" style={{ height: 160 }} /> : null}
      {data && data.items.length === 0 ? <span className="muted" style={{ fontSize: 14, padding: "12px 0" }}>{fixedStatus ? "Nothing is waiting for review." : "No recipes match."}</span> : null}
      {data?.items.map((r) => (
        <div key={r.id} className="card stack gap8" style={{ padding: 12 }}>
          <button onClick={() => onOpen(r.id)} className="row gap10" style={{ border: "none", background: "none", color: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }}>
            <span className="grow stack" style={{ gap: 3, minWidth: 0 }}>
              <span style={{ fontSize: 15, fontWeight: 700 }}>{r.name}</span>
              <span className="faint" style={{ fontSize: 12, fontWeight: 600 }}>
                {[r.state || r.region, STATUS_LABEL[r.status] ?? r.status, r.image ? "has photo" : "no photo", r.origin === "ai" && r.requestedQuery ? `searched: “${r.requestedQuery}”` : ""].filter(Boolean).join(" · ")}
              </span>
              <OriginBadge origin={r.origin} status={r.status} />
            </span>
            <Ms n="chevron_right" style={{ color: "var(--ink3)" }} />
          </button>
          {r.status === "pending_review" ? (
            <div className="row gap8">
              <button className="btn btn-tint t-brand grow" disabled={busy === r.id} onClick={() => onOpen(r.id)}><Ms n="rate_review" />Check</button>
              <button className="btn btn-tint grow" style={{ background: "var(--freshTint)", color: "var(--fresh)" }} disabled={busy === r.id} onClick={() => act(r, "approve")}><Ms n="check" />Approve</button>
              <button className="btn btn-tint grow" style={{ background: "var(--heatTint)", color: "var(--heat)" }} disabled={busy === r.id} onClick={() => act(r, "reject")}><Ms n="close" />Reject</button>
            </div>
          ) : null}
        </div>
      ))}
      {data && data.total > data.items.length ? <span className="faint" style={{ fontSize: 12 }}>Showing the {data.items.length} most recently changed of {data.total}. Filter by name to find others.</span> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ bulk import */

function Import({ onDone }: { onDone: (msg: string) => void }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [report, setReport] = useState<(ImportReport & { dryRun: boolean }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (dryRun: boolean) => {
    let recipes: unknown;
    try {
      const parsed = JSON.parse(text);
      recipes = Array.isArray(parsed) ? parsed : (parsed as { recipes?: unknown }).recipes;
    } catch {
      return setError("That isn't valid JSON. Paste a list of recipes: [ { \"name\": … }, … ]");
    }
    if (!Array.isArray(recipes) || !recipes.length) return setError("Paste a JSON list with at least one recipe.");
    if (recipes.length > 500) return setError("Import up to 500 recipes at a time.");
    setBusy(true);
    setError(null);
    const res = await studio<ImportReport>("/api/studio/import", { json: { recipes, dryRun, status } });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setReport({ ...res.data, dryRun });
    if (!dryRun) onDone(`Imported ${res.data.imported.length} recipe${res.data.imported.length === 1 ? "" : "s"}`);
  };

  return (
    <div className="stack gap12">
      <span className="muted" style={{ fontSize: 13.5, lineHeight: 1.5 }}>Paste recipes as JSON, in the same format as the files in data/library. Check first: nothing is saved until you press Import. Recipes that look like one already in the library are skipped.</span>
      <input type="file" accept="application/json,.json" aria-label="Choose a JSON file" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setReport(null); } }} />
      <textarea className="sinput" rows={8} value={text} onChange={(e) => { setText(e.target.value); setReport(null); }} placeholder='[ { "name": "Thalipeeth", "region": "West", "state": "Maharashtra", … } ]' aria-label="Recipes as JSON" style={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5 }} />
      <div className="row gap8">
        <span style={{ fontSize: 13, fontWeight: 700 }}>Save as</span>
        <button className="chip sm plain" aria-pressed={status === "draft"} onClick={() => { setStatus("draft"); setReport(null); }}>Drafts</button>
        <button className="chip sm plain" aria-pressed={status === "published"} onClick={() => { setStatus("published"); setReport(null); }}>Published</button>
      </div>
      <div className="row gap8">
        <button className="btn btn-secondary grow" disabled={busy || !text.trim()} onClick={() => run(true)}>{busy ? <span className="spinner" style={{ width: 18, height: 18 }} /> : <Ms n="fact_check" />}Check</button>
        <button className="btn btn-primary grow" disabled={busy || !report?.dryRun || report.imported.length === 0} onClick={() => run(false)}><Ms n="upload" />Import{report?.dryRun ? ` ${report.imported.length}` : ""}</button>
      </div>
      {error ? <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: "var(--heat)" }}>{error}</span> : null}
      {report ? (
        <div className="card stack gap10" style={{ padding: 14, fontSize: 13.5, lineHeight: 1.5 }}>
          <span style={{ fontWeight: 800 }}>{report.dryRun ? `${report.imported.length} of ${report.total} ready to import` : `${report.imported.length} of ${report.total} imported`}</span>
          {report.imported.length ? <span className="muted">{report.imported.slice(0, 30).map((i) => i.name).join(", ")}{report.imported.length > 30 ? "…" : ""}</span> : null}
          {report.duplicates.length ? (
            <div className="stack" style={{ gap: 2 }}>
              <span style={{ fontWeight: 800, color: "var(--saffronInk)" }}>{report.duplicates.length} skipped as duplicates</span>
              {report.duplicates.slice(0, 40).map((d, n) => <span key={n}>• {d.name} looks like “{d.existing}”</span>)}
            </div>
          ) : null}
          {report.invalid.length ? (
            <div className="stack" style={{ gap: 2 }}>
              <span style={{ fontWeight: 800, color: "var(--heat)" }}>{report.invalid.length} need fixing</span>
              {report.invalid.slice(0, 40).map((d, n) => <span key={n}>• {d.name}: {d.problems.slice(0, 3).join("; ")}</span>)}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ AI use */

interface UsageData {
  usage: { day: string; calls: number; failed: number; neurons: number; budget: number; byFeature: { feature: string; calls: number; neurons: number }[] };
  counts: Record<string, number>;
  ai: { enabled: boolean; model: string; vision: boolean; research: string[] };
  storage: string;
}

function Usage() {
  const [data, setData] = useState<UsageData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    studio<UsageData>("/api/studio/usage").then((res) => (res.ok ? setData(res.data) : setError(res.error)));
  }, []);
  if (error) return <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: "var(--heat)" }}>{error}</span>;
  if (!data) return <div className="skel" style={{ height: 200 }} />;
  const { usage, ai, counts } = data;
  const pct = usage.budget ? Math.min(100, Math.round((usage.neurons / usage.budget) * 100)) : 0;
  return (
    <div className="stack gap12">
      <div className="card stack gap10" style={{ padding: 14 }}>
        <span className="h-section" style={{ fontSize: 19 }}>Today&apos;s AI allowance</span>
        <div style={{ height: 12, borderRadius: 99, background: "var(--surface2)", overflow: "hidden" }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Share of today's AI allowance used">
          <div style={{ width: `${pct}%`, height: "100%", background: pct >= 90 ? "var(--heat)" : "var(--brand)" }} />
        </div>
        <span style={{ fontSize: 14, fontWeight: 700 }}>{usage.neurons.toLocaleString()} of {usage.budget.toLocaleString()} neurons used ({pct}%)</span>
        <span className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>
          {usage.calls} model call{usage.calls === 1 ? "" : "s"} today{usage.failed ? `, ${usage.failed} failed` : ""}. The allowance is limited and starts again at midnight UTC (5:30 am India time). When it runs out, the AI helper pauses and the recipe library keeps working.
        </span>
        {usage.byFeature.map((f) => <span key={f.feature} className="row" style={{ justifyContent: "space-between", fontSize: 13 }}><span>{f.feature}</span><span className="faint">{f.calls} calls · {Math.round(f.neurons)} neurons</span></span>)}
      </div>
      <div className="card stack gap6" style={{ padding: 14, fontSize: 13.5, lineHeight: 1.5 }}>
        <span className="h-section" style={{ fontSize: 19 }}>Set-up</span>
        <span>AI helper: <b>{ai.enabled ? "switched on" : "not configured"}</b>{ai.enabled ? ` (${ai.model})` : ""}</span>
        <span>Photo reading: <b>{ai.vision ? "on" : "off"}</b></span>
        <span>Recipe research: <b>{ai.research.join(", then ") || "none"}</b></span>
        <span>Library storage: <b>{data.storage === "supabase" ? "Supabase database" : "files on this server (no database configured)"}</b></span>
      </div>
      <div className="card stack gap6" style={{ padding: 14, fontSize: 13.5 }}>
        <span className="h-section" style={{ fontSize: 19 }}>Library</span>
        {Object.keys(STATUS_LABEL).filter((s) => s !== "all").map((s) => <span key={s} className="row" style={{ justifyContent: "space-between" }}><span>{STATUS_LABEL[s]}</span><b>{counts[s] ?? 0}</b></span>)}
        <span className="row" style={{ justifyContent: "space-between" }}><span>AI-discovered and approved</span><b>{counts["ai:published"] ?? 0}</b></span>
      </div>
    </div>
  );
}
