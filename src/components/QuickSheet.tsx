"use client";
import { useRouter } from "next/navigation";
import { Sheet } from "@/components/ui";
import { useApp } from "@/lib/store";

const OPTS: [number, string][] = [[10, "Super quick"], [15, "A quick bite"], [20, "Weeknight fast"], [30, "Proper meal"]];

export function QuickSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const runIdeas = useApp((s) => s.runIdeas);
  const pick = (m: number) => {
    runIdeas({ mode: "quick", timeMin: m }, { fresh: true });
    onClose();
    router.push("/ideas");
  };
  return (
    <Sheet onClose={onClose} label="How much time do you have?">
      <div className="stack gap4">
        <span className="serif" style={{ fontSize: 26, lineHeight: 1.1 }}>How much time do you have?</span>
        <span className="muted" style={{ fontSize: 14 }}>Includes prep and cooking. Shazia will use what&apos;s in your kitchen.</span>
      </div>
      <div className="grid2">
        {OPTS.map(([m, d]) => (
          <button key={m} onClick={() => pick(m)} className="quick-opt">
            <span style={{ fontSize: 20, fontWeight: 800 }}>{m} min</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>{d}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
