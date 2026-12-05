"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { DietMark, Ms, Photo } from "@/components/ui";
import { totalMin } from "@/lib/kitchen";
import type { Recipe } from "@/lib/types";

/** Compact recipe row used in chat, swaps, leftovers, explore and the cookbook. */
export function RecipeMini({ recipe, sub, right, onOpen }: { recipe: Recipe; sub?: ReactNode; right?: ReactNode; onOpen?: () => void }) {
  const body = (
    <>
      <div style={{ width: 64, height: 64, flexShrink: 0 }}>
        <Photo k={recipe.photoKey} img={recipe.image} w={300} radius={16} credit={false} />
      </div>
      <div className="grow stack gap4">
        <span className="row gap6">
          <DietMark diet={recipe.diet} />
          <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>{recipe.name}</span>
        </span>
        <span style={{ fontSize: 12, color: "var(--ink3)", fontWeight: 600 }}>{sub ?? `${totalMin(recipe)} min · ${recipe.difficulty}`}</span>
      </div>
    </>
  );
  return (
    <div className="card row gap12" style={{ padding: 10, borderRadius: 20 }}>
      {onOpen ? (
        <button onClick={onOpen} className="row gap12 grow" style={{ border: "none", background: "none", color: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }}>
          {body}
        </button>
      ) : (
        <Link href={`/recipe/${encodeURIComponent(recipe.id)}`} className="row gap12 grow" style={{ color: "inherit" }}>
          {body}
        </Link>
      )}
      {right ?? <Ms n="chevron_right" style={{ color: "var(--ink3)" }} />}
    </div>
  );
}
