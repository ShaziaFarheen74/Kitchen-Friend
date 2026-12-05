/*
 * "What can I cook?" from the recipe library (no AI, no Supabase: the bundled library).
 * The person's own main items must drive the answer, not onion and tomato, which are in almost everything.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { libraryIdeas, type IdeasInput } from "../src/lib/library/ideas";

const ask = (pantry: string[], extra: Partial<IdeasInput> = {}) =>
  libraryIdeas({ mode: "pantry", pantry: pantry.map((name) => ({ name, qty: 2, unit: "" })), prefs: {}, timeMin: 30, refine: [], exclude: [], leftover: null, ...extra });

const usesPotato = (names: string[]) => names.every((n) => /aloo|potato|batata/i.test(n));

test("potatoes, tomatoes and onion → potato dishes, not an omelette or paneer bhurji", async () => {
  const { ideas } = await ask(["Potatoes", "Tomatoes", "Onion"]);
  const names = ideas.map((i) => i.recipe.name);
  assert.ok(names.length >= 2, names.join(", "));
  assert.ok(!names.some((n) => /omelette|paneer|egg|chicken/i.test(n)), names.join(", "));
  // Every idea uses the potatoes; the recipe page itself says what else to buy.
  for (const idea of ideas) assert.ok(idea.recipe.ingredients.some((i) => /potato|aloo/i.test(i.name)), `${idea.recipe.name} has no potato`);
  assert.ok(usesPotato(names.slice(0, 1)) || ideas[0].recipe.ingredients.some((i) => /potato/i.test(i.name)));
});

test("paneer in the kitchen → paneer dishes first", async () => {
  const { ideas } = await ask(["Paneer", "Onion", "Tomatoes", "Capsicum"], { timeMin: 45 });
  assert.match(ideas[0].recipe.name, /paneer/i, ideas.map((i) => i.recipe.name).join(", "));
});

test("a dish whose main ingredient is missing is not offered as something you can cook", async () => {
  const { ideas } = await ask(["Rice", "Curd", "Onion"], { timeMin: 40 });
  for (const idea of ideas) {
    assert.ok(!/omelette|bhurji|chicken|fish|mutton/i.test(idea.recipe.name), idea.recipe.name);
  }
});

test("library ideas carry only their own photo, never a stock picture of another dish", async () => {
  const { ideas } = await ask(["Potatoes", "Tomatoes", "Onion"]);
  for (const idea of ideas) assert.equal(idea.recipe.photoKey, "", idea.recipe.name);
});

test("carrots, milk, ghee and cream → gajar ka halwa, with no time limit asked", async () => {
  const { ideas } = await ask(["Carrots", "Milk", "Ghee", "Cream"], { timeMin: null });
  assert.equal(ideas[0].recipe.name, "Gajar ka Halwa", ideas.map((i) => i.recipe.name).join(", "));
});

test("milk is not coconut milk: a fish curry is never offered for milk and carrots", async () => {
  const { ideas } = await ask(["Carrots", "Milk"], { timeMin: null });
  assert.ok(!ideas.some((i) => i.recipe.diet === "nonveg"), ideas.map((i) => i.recipe.name).join(", "));
});

test("sweets do not crowd out meals when the kitchen is for a meal", async () => {
  const { ideas } = await ask(["Chicken", "Onion", "Tomatoes"], { timeMin: null });
  assert.ok(ideas.every((i) => /chicken/i.test(i.recipe.name)), ideas.map((i) => i.recipe.name).join(", "));
});

test("meal tabs show only that meal's dishes", async () => {
  const { mealDishes } = await import("../src/lib/library/service");
  const desserts = await mealDishes("desserts", { limit: 40 });
  assert.ok(desserts.items.every((c) => c.courses.includes("dessert")));
  assert.ok(desserts.items.some((c) => c.name === "Gajar ka Halwa"));
  const dinner = await mealDishes("dinner", { vegOnly: true });
  assert.ok(dinner.items.length >= 10 && dinner.items.every((c) => c.courses.includes("dinner") && c.diet === "veg"));
});
