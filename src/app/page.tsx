"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { QuickSheet } from "@/components/QuickSheet";
import { VoiceSheet } from "@/components/VoiceSheet";
import { DietMark, Ms, Photo, Shazia } from "@/components/ui";
import { ApiError, get } from "@/lib/api";
import { RECENT_ITEMS } from "@/lib/data/content";
import { greeting, titleCase } from "@/lib/kitchen";
import type { LibraryCard } from "@/lib/library/types";
import { useApp } from "@/lib/store";
import type { IdeasMode } from "@/lib/types";

/*
 * Home, in three plain steps:
 *   1. Pick a meal (breakfast, lunch, dinner, snacks, desserts) and see dishes for it.
 *   2. Or pick what is going on in the kitchen (leftovers, a missing item, no time...).
 *   3. Or, if you are stuck, tell Shazia what is left in the kitchen and get dishes you can make.
 * No quantities and no time limit asked first.
 */

type Meal = "breakfast" | "lunch" | "dinner" | "snacks" | "desserts";
const MEALS: [Meal, string, string][] = [
  ["breakfast", "Breakfast", "free_breakfast"],
  ["lunch", "Lunch", "lunch_dining"],
  ["dinner", "Dinner", "dinner_dining"],
  ["snacks", "Snacks", "tapas"],
  ["desserts", "Desserts", "icecream"],
];
const EXPLORE_COURSE: Record<Meal, string> = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snacks: "snack", desserts: "dessert" };

/** The meal that fits the time of day. */
function mealNow(): Meal {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 18 ? "snacks" : "dinner";
}

// Kept between visits to the home screen so the tabs do not reload every time.
const mealCache: Partial<Record<string, LibraryCard[]>> = {};

/** Everyday things people usually have, offered as one-tap adds. */
const QUICK_ADD = [...new Set([...RECENT_ITEMS, "Rice", "Eggs", "Paneer", "Milk", "Carrots", "Curd", "Bread", "Chicken", "Dal"])];

export default function Home() {
  const router = useRouter();
  const data = useApp((s) => s.data);
  const account = useApp((s) => s.account);
  const setTheme = useApp((s) => s.setTheme);
  const runIdeas = useApp((s) => s.runIdeas);
  const recipe = useApp((s) => s.recipe);
  const say = useApp((s) => s.say);
  const [quick, setQuick] = useState(false);

  const items = Object.values(data.pantry);
  const soon = items.filter((i) => i.soon || i.cat === "left");
  const cookR = data.cook ? recipe(data.cook.recipeId) : null;

  const ideas = (mode: IdeasMode) => {
    if (items.length === 0) {
      say("Tell Shazia what's in your kitchen first", true);
      document.getElementById("friend")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    runIdeas({ mode, timeMin: null }, { fresh: true });
    router.push("/ideas");
  };

  const situations: [string, string, string, string, () => void][] = [
    ["Leftover rescue", "Reuse cooked food safely", "recycling", "plum", () => router.push("/leftover")],
    ["Missing an ingredient", "Find a smart swap", "swap_horiz", "brand", () => router.push("/missing")],
    ["Quick meal", "Short on time?", "timer", "saffron", () => setQuick(true)],
    ["Use before it spoils", soon[0] ? `Your ${soon[0].name.toLowerCase()} needs using` : "Cook what won't last", "eco", "fresh", () => (soon.length ? ideas("expiring") : router.push("/pantry"))],
    ["Surprise me", "Something new tonight", "casino", "heat", () => ideas("surprise")],
    ["Fix my dish", "Too salty, spicy, watery…", "healing", "danger", () => router.push("/fix")],
  ];
  const initial = (data.name || (account?.kind === "guest" ? "G" : "S")).charAt(0).toUpperCase();

  return (
    <main className="page">
      <div className="page-pad row" style={{ justifyContent: "space-between", paddingTop: 8 }}>
        <div className="stack" style={{ gap: 2 }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: "var(--ink3)" }}>{greeting(data.name)}</span>
          <span className="serif" style={{ fontSize: 22, lineHeight: 1.1 }}>
            Shazia&apos;s <em>Kitchen Friend</em>
          </span>
        </div>
        <div className="row gap8">
          <button className="icon-btn theme-btn" onClick={() => setTheme(data.theme === "light" ? "dark" : "light")} aria-label="Switch light or dark mode">
            <Ms n={data.theme === "light" ? "dark_mode" : "light_mode"} />
          </button>
          <Link href="/profile" aria-label="Your profile" className="icon-btn" style={{ border: "none", background: "linear-gradient(135deg,#D91E63,#FFB627)", color: "#FFFFFF", fontSize: 16, fontWeight: 800 }}>
            {initial}
          </Link>
        </div>
      </div>

      <div className="page-pad" style={{ paddingTop: 20 }}>
        <h1 className="h-display" style={{ margin: 0 }}>
          What shall we <em className="brand">cook</em> today?
        </h1>
      </div>

      <MealTabs diet={data.prefs.diet} />

      {data.cook && cookR ? (
        <div className="page-pad" style={{ paddingTop: 18 }}>
          <div className="row gap12" style={{ padding: 10, background: "var(--surface)", border: "1.5px solid var(--brand)", borderRadius: 20 }}>
            <div style={{ width: 52, height: 52, flexShrink: 0 }}><Photo k={cookR.photoKey} img={cookR.image} w={300} radius={14} credit={false} /></div>
            <div className="grow stack" style={{ gap: 5 }}>
              <span className="overline" style={{ color: "var(--brandInk)" }}>Pick up where you left off</span>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{cookR.name} · Step {data.cook.step + 1} of {cookR.steps.length || "?"}</span>
              <div style={{ height: 5, borderRadius: 3, background: "var(--surface3)" }}>
                <div style={{ width: `${cookR.steps.length ? Math.round(((data.cook.step + 1) / cookR.steps.length) * 100) : 0}%`, height: 5, borderRadius: 3, background: "var(--brand)" }} />
              </div>
            </div>
            <Link href={`/cook/${encodeURIComponent(cookR.id)}`} aria-label="Resume cooking" className="icon-btn" style={{ width: 46, height: 46, border: "none", background: "var(--brand)", color: "#FFFFFF" }}>
              <Ms n="play_arrow" fill size={26} />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="page-pad stack gap12" style={{ paddingTop: 28 }}>
        <span className="h-section">What&apos;s happening in your kitchen?</span>
        <div className="grid2">
          {situations.map(([t, d, icon, tone, go]) => (
            <button key={t} className="sit" onClick={go}>
              <span className="ico" style={{ background: `var(--${tone}Tint)`, color: tone === "fresh" || tone === "heat" || tone === "danger" ? `var(--${tone})` : `var(--${tone}Ink)` }}>
                <Ms n={icon} fill size={22} />
              </span>
              <span className="stack" style={{ gap: 2 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{t}</span>
                <span style={{ fontSize: 12, lineHeight: 1.35, color: "var(--ink3)" }}>{d}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <Friend onGo={() => ideas("pantry")} />

      {quick ? <QuickSheet onClose={() => setQuick(false)} /> : null}
    </main>
  );
}

/* ------------------------------------------------------------------ 1. meal tabs */

function MealTabs({ diet }: { diet: string }) {
  const [meal, setMeal] = useState<Meal>(mealNow);
  const key = `${meal}|${diet}`;
  const [state, setState] = useState<{ key: string; items: LibraryCard[] | null; error: string | null }>({ key, items: mealCache[key] ?? null, error: null });
  const shown = state.key === key ? state : { key, items: mealCache[key] ?? null, error: null };

  useEffect(() => {
    if (mealCache[key]) return;
    let live = true;
    get<{ items: LibraryCard[] }>(`/api/recipes/meal?meal=${meal}&diet=${encodeURIComponent(diet)}&limit=12`)
      .then((res) => {
        mealCache[key] = res.items;
        if (live) setState({ key, items: res.items, error: null });
      })
      .catch((e) => live && setState({ key, items: null, error: e instanceof ApiError ? e.message : "Couldn't load dishes." }));
    return () => {
      live = false;
    };
  }, [key, meal, diet]);

  const label = MEALS.find(([m]) => m === meal)![1];
  return (
    <div className="stack gap12" style={{ paddingTop: 18 }}>
      <div className="row wrap" role="tablist" aria-label="Meal" style={{ gap: 8, padding: "0 20px" }}>
        {MEALS.map(([m, text, icon]) => (
          <button key={m} role="tab" aria-selected={meal === m} className="tabpill" aria-pressed={meal === m} onClick={() => setMeal(m)} style={{ height: 40, display: "flex", alignItems: "center", gap: 6 }}>
            <Ms n={icon} size={18} />{text}
          </button>
        ))}
      </div>
      {shown.error ? (
        <div className="page-pad"><div className="note" style={{ background: "var(--surface2)", color: "var(--ink2)" }}><Ms n="cloud_off" />{shown.error}</div></div>
      ) : (
        <div className="hscroll" style={{ gap: 12, padding: "0 20px 4px" }} role="tabpanel" aria-label={`${label} dishes`} aria-busy={!shown.items}>
          {shown.items
            ? shown.items.map((c) => (
                <Link key={c.id} href={`/recipe/${encodeURIComponent(c.id)}`} className="stack gap6" style={{ width: 150, flexShrink: 0, color: "var(--ink)" }}>
                  <div style={{ height: 120 }}><Photo k={c.photoKey} img={c.image} w={400} radius={18} alt={c.name} credit={false} /></div>
                  <span className="row gap6" style={{ alignItems: "flex-start" }}>
                    <DietMark diet={c.diet} style={{ marginTop: 4, flexShrink: 0 }} />
                    <span className="serif" style={{ fontSize: 16, lineHeight: 1.15 }}>{c.name}</span>
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>{c.totalMin} min · {c.state || c.region}</span>
                </Link>
              ))
            : [0, 1, 2].map((i) => <div key={i} className="skel" style={{ width: 150, height: 170, flexShrink: 0, borderRadius: 18 }} />)}
          {shown.items ? (
            <Link href={`/explore?course=${EXPLORE_COURSE[meal]}`} className="stack" style={{ width: 120, height: 120, flexShrink: 0, borderRadius: 18, background: "var(--surface2)", color: "var(--brandInk)", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13, fontWeight: 800, textAlign: "center" }}>
              <Ms n="arrow_forward" size={24} />
              All {label.toLowerCase()}
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ 3. "your friend" */

function Friend({ onGo }: { onGo: () => void }) {
  const pantry = useApp((s) => s.data.pantry);
  const addPantry = useApp((s) => s.addPantry);
  const removePantry = useApp((s) => s.removePantry);
  const [text, setText] = useState("");
  const [voice, setVoice] = useState(false);
  const names = Object.keys(pantry);
  const has = (n: string) => names.some((x) => x.toLowerCase() === n.toLowerCase());

  const add = () => {
    // "potatoes, rice and curd" → three items
    const list = text.split(/,|\band\b|\n/i).map((s) => titleCase(s.trim())).filter((s) => s.length > 1);
    if (list.length) addPantry(list);
    setText("");
  };

  return (
    <div className="page-pad" style={{ paddingTop: 28, paddingBottom: 8 }} id="friend">
      <div className="card stack gap14" style={{ padding: 18, borderRadius: 26, background: "var(--plumTint)", border: "none" }}>
        <div className="row gap12">
          <Shazia size={48} />
          <div className="stack" style={{ gap: 2 }}>
            <span className="serif" style={{ fontSize: 22, lineHeight: 1.1 }}>Confused what to cook?</span>
            <span style={{ fontSize: 14, color: "var(--ink2)" }}>I&apos;m your friend. Tell me what&apos;s left in your kitchen.</span>
          </div>
        </div>

        <form className="row gap8" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <div className="input grow" style={{ padding: "0 12px", background: "var(--surface)" }}>
            <Ms n="kitchen" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. carrots, milk, rice" aria-label="What's in your kitchen" enterKeyHint="done" />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: "auto", padding: "0 18px", height: 52 }} disabled={!text.trim()}>Add</button>
        </form>

        {names.length ? (
          <div className="stack gap8">
            <span className="overline">In your kitchen</span>
            <div className="row wrap gap6">
              {names.map((n) => (
                <button key={n} className="pill" onClick={() => removePantry(n)} aria-label={`Remove ${n}`} style={{ display: "flex", alignItems: "center", gap: 4, border: "none", cursor: "pointer", background: "var(--surface)", color: "var(--ink)", fontWeight: 700 }}>
                  {n}<Ms n="close" size={15} style={{ color: "var(--ink3)" }} />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="stack gap8">
          <span className="overline">Tap to add</span>
          <div className="row wrap gap6">
            {QUICK_ADD.filter((n) => !has(n)).slice(0, 10).map((n) => (
              <button key={n} className="pill" onClick={() => addPantry([n])} style={{ display: "flex", alignItems: "center", gap: 4, border: "1px dashed var(--line2)", cursor: "pointer", background: "transparent", color: "var(--ink2)" }}>
                <Ms n="add" size={15} />{n}
              </button>
            ))}
          </div>
        </div>

        <div className="row gap8">
          <Link href="/snap" className="btn btn-tint grow" style={{ background: "var(--surface)", color: "var(--brandInk)" }}><Ms n="photo_camera" />Snap fridge</Link>
          <button className="btn btn-tint grow" onClick={() => setVoice(true)} style={{ background: "var(--surface)", color: "var(--plumInk)" }}><Ms n="mic" />Speak</button>
        </div>

        <button className="btn btn-primary" onClick={onGo} disabled={!names.length} style={{ fontSize: 15 }}>
          <Ms n="auto_awesome" fill />
          {names.length ? `Show Me Dishes · ${names.length} item${names.length > 1 ? "s" : ""}` : "Add what you have to see dishes"}
        </button>
        <Link href="/chat" className="row gap6" style={{ justifyContent: "center", fontSize: 13, fontWeight: 700, color: "var(--plumInk)" }}>
          <Ms n="forum" size={18} />Or just chat with Shazia
        </Link>
      </div>
      {voice ? <VoiceSheet onClose={() => setVoice(false)} /> : null}
    </div>
  );
}
