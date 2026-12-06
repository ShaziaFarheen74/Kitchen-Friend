import { aiRoute } from "@/lib/ai/route";
import { structured, type ChatMessage } from "@/lib/ai/llm";
import { ChatIn, ChatOut } from "@/lib/ai/schemas";
import { SYSTEM, kitchenContext, userInput } from "@/lib/ai/prompts";
import { toIdea } from "@/lib/ai/map";
import { demoChat } from "@/lib/ai/demo";
import { preferLibrary } from "@/lib/library/ideas";
import { libraryAnswer } from "@/lib/library/ask";
import { DEFAULT_PREFS } from "@/lib/kitchen";
import type { ChatAction } from "@/lib/types";

export const maxDuration = 120;

// "Ask Shazia": the recipe library answers first ("I have carrots and milk", "how do I make poha",
// "quick dinner"); the model is asked only for what the library cannot answer.
export const POST = aiRoute({
  feature: "chat",
  input: ChatIn,
  local: async (i) => (i.image ? null : libraryAnswer(i.messages[i.messages.length - 1].text, i.prefs)),
  demo: (i) => {
    const last = i.messages[i.messages.length - 1].text;
    if (i.image)
      return {
        reply: "I can see tomatoes, capsicum, carrots, spinach, and curd. The spinach looks like it needs using soon. Want ideas with these?",
        understood: [], ideas: [], remember: ["tomatoes", "capsicum", "carrots", "spinach", "curd"],
        action: { type: "add_pantry", items: ["Tomatoes", "Capsicum", "Carrots", "Spinach", "Curd"], label: "Add to My Kitchen" } as ChatAction,
      };
    return demoChat(last, i.prefs.household ?? DEFAULT_PREFS.household);
  },
  run: async (i) => {
    const household = i.prefs.household ?? DEFAULT_PREFS.household;
    // Earlier turns go in as plain history; the latest user turn carries kitchen context (+ photo).
    const history: ChatMessage[] = i.messages.slice(0, -1).map((m) => ({
      role: m.role,
      content: m.role === "user" ? userInput(m.text) : m.text,
    }));
    if (history.length && history[0].role !== "user") history.shift();
    const last = i.messages[i.messages.length - 1];
    const ctx = `${kitchenContext(i.pantry, i.prefs)}${i.remember.length ? `\nFrom earlier in our chat: ${i.remember.join(", ")}` : ""}`;
    const out = await structured({
      schema: ChatOut,
      system: SYSTEM.chat,
      user: `${ctx}\n${userInput(last.text)}`,
      images: i.image ? [i.image] : undefined,
      history: history.slice(-12),
      maxTokens: 1800,
    });
    const ideas = out.ideas.filter((o) => o.name.trim() && o.ingredients.length).slice(0, 3);
    const a = out.action;
    const action: ChatAction | null =
      a.type === "fix" && a.fixProblem !== "none" ? { type: "fix", problem: a.fixProblem, label: a.label || "Open Fix My Dish" }
      : a.type === "swap" && a.missing ? { type: "swap", dish: a.dish, missing: a.missing, label: a.label || "See All Swaps" }
      : a.type === "ideas" ? { type: "ideas", mode: "pantry", label: a.label || "Show Me Ideas" }
      : a.type === "add_pantry" && a.items.length ? { type: "add_pantry", items: a.items.slice(0, 15), label: a.label || "Add to My Kitchen" }
      : null;
    return {
      reply: out.reply,
      understood: out.understood.slice(0, 5),
      ideas: await preferLibrary(ideas.map((o) => toIdea(o, household))),
      action,
      remember: out.remember.slice(0, 10),
    };
  },
});
