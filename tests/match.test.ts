import assert from "node:assert/strict";
import { test } from "node:test";
import { likelySameDish, nameKeys, searchNames, stripNoise } from "../src/lib/library/match";
import { allowedLicence } from "../src/lib/library/photos";
import { checkRecipe, slugify } from "../src/lib/library/schema";

/* Dish-name matching: spelling, transliteration, regional names; and not too broad. */

const lib = [
  { id: "bisi-bele-bath", name: "Bisi Bele Bath", altNames: ["Bisi Bele Bhath", "Bisibelebath", "Bisi Bele Huli Anna"] },
  { id: "hyd-biryani", name: "Hyderabadi Chicken Dum Biryani", altNames: ["Chicken Biryani", "Hyderabadi Biryani"] },
  { id: "lko-biryani", name: "Lucknowi Chicken Biryani", altNames: ["Awadhi Biryani"] },
  { id: "kol-biryani", name: "Kolkata Chicken Biryani", altNames: [] },
  { id: "pav-bhaji", name: "Pav Bhaji", altNames: ["Pao Bhaji"] },
  { id: "dal-makhani", name: "Dal Makhani", altNames: ["Maa ki Dal"] },
  { id: "dal-tadka", name: "Dal Tadka", altNames: ["Tadka Dal", "Dal Fry"] },
  { id: "dahi-bhalla", name: "Dahi Bhalla", altNames: ["Dahi Vada"] },
  { id: "veg-pulao", name: "Vegetable Pulao", altNames: ["Veg Pulav", "Pulao"] },
  { id: "idli", name: "Idli", altNames: ["Idly"] },
  { id: "masala-dosa", name: "Masala Dosa", altNames: ["Masale Dose"] },
  { id: "neer-dosa", name: "Neer Dosa", altNames: [] },
  { id: "puri", name: "Bedmi Puri with Aloo Sabzi", altNames: ["Bedmi Poori"] },
  { id: "paneer-tikka", name: "Paneer Tikka", altNames: [] },
  { id: "aloo-tikki", name: "Aloo Tikki", altNames: [] },
  { id: "chicken-65", name: "Chicken 65", altNames: [] },
  { id: "kheer", name: "Rice Kheer", altNames: ["Chawal ki Kheer", "Payasam"] },
  { id: "thepla", name: "Methi Thepla", altNames: [] },
  { id: "rasam", name: "Tomato Rasam", altNames: ["Thakkali Rasam"] },
];

// [what is typed, expected outcome ("*" = any), expected first match (null = don't care)]
const cases: [string, string, string | null][] = [
  ["Bisi Bele Bath", "one", "bisi-bele-bath"], ["bisi bele bhath", "one", "bisi-bele-bath"], ["BISIBELEBATH", "one", "bisi-bele-bath"],
  ["bisi bele baath", "one", "bisi-bele-bath"], ["bissi belle bath", "one", "bisi-bele-bath"], ["bisi bela bath", "one", "bisi-bele-bath"],
  ["Chicken Biryani", "one", "hyd-biryani"], ["chicken biriyani", "one", "hyd-biryani"], ["chiken briyani", "*", "hyd-biryani"],
  ["biryani", "many", null], ["pav bhaaji", "one", "pav-bhaji"], ["pao bhaji recipe", "one", "pav-bhaji"], ["how to make pav bhaji", "one", "pav-bhaji"],
  ["dal", "many", null], ["dahi", "one", "dahi-bhalla"], ["daal makhni", "one", "dal-makhani"], ["idly", "one", "idli"], ["iddli", "one", "idli"],
  ["dosa", "many", null], ["masala dosai", "one", "masala-dosa"], ["veg pulav", "one", "veg-pulao"], ["pulaw", "one", "veg-pulao"],
  ["paneer tikka", "one", "paneer-tikka"], ["panir tikka", "one", "paneer-tikka"], ["aloo tikka", "*", null], ["chicken 65", "one", "chicken-65"], ["chicken 56", "none", null],
  ["kheer", "one", "kheer"], ["khir", "one", "kheer"], ["thepla", "one", "thepla"], ["tepla", "one", "thepla"],
  ["Burmese Khow Suey", "none", null], ["khow suey", "none", null], ["pizza", "none", null], ["puri", "one", "puri"], ["pasta", "none", null],
  ["tikka masala", "none", null], ["rasam", "one", "rasam"], ["rasmalai", "none", null], ["dalma", "none", null], ["id", "none", null], ["dam", "none", null],
];

for (const [typed, want, id] of cases) {
  test(`search "${typed}" → ${want}${id ? ` (${id})` : ""}`, () => {
    const r = searchNames(typed, lib);
    if (want !== "*") assert.equal(r.outcome, want, `matches: ${r.matches.map((m) => `${m.item.id}:${m.kind}`).join(" ")}`);
    if (id) assert.equal(r.matches[0]?.item.id, id);
  });
}

test("case, punctuation and filler words do not matter", () => {
  assert.equal(nameKeys("  PAV-BHAJI!! ").key, nameKeys("pav bhaji").key);
  assert.equal(stripNoise("how to make pav bhaji recipe"), "pav bhaji");
});

test("different dishes with similar names are not treated as the same dish", () => {
  assert.equal(likelySameDish({ id: "a", name: "Makki ki Roti", altNames: ["Makki Roti"] }, { id: "b", name: "Akki Roti", altNames: [] }), false);
  assert.equal(likelySameDish({ id: "a", name: "Masala Dosa", altNames: [] }, { id: "b", name: "Neer Dosa", altNames: [] }), false);
  assert.equal(likelySameDish({ id: "a", name: "Bisi Bele Bath", altNames: [] }, { id: "b", name: "Bisibelebath", altNames: [] }), true);
});

test("only licences that allow reuse are accepted for photographs", () => {
  for (const ok of ["cc0", "pdm", "by", "by-sa", "CC BY-SA 4.0", "cc-by-3.0", "Public domain"]) assert.ok(allowedLicence(ok), ok);
  for (const no of ["by-nc", "by-nd", "by-nc-sa", "CC BY-NC 4.0", "all rights reserved", "", "fair use", "GFDL"]) assert.equal(allowedLicence(no), null, no);
});

test("a recipe must be complete and self-consistent to be accepted", () => {
  const good = {
    name: "Test Lemon Rice", region: "South", state: "Tamil Nadu", courses: ["lunch"], diet: "veg", prepMin: 5, cookMin: 10, servings: 4, difficulty: "Easy",
    ingredients: [{ name: "Cooked rice", qty: 3, unit: "cups" }, { name: "Lemon juice", qty: 2, unit: "tbsp" }, { name: "Mustard seeds", qty: 1, unit: "tsp" }],
    steps: [{ text: "Heat oil and splutter the mustard seeds until they pop." }, { text: "Add the cooked rice and toss gently until heated through." }, { text: "Take off the heat, stir in the lemon juice and serve warm." }],
  };
  assert.equal(checkRecipe(good).ok, true);
  assert.equal(checkRecipe({ ...good, steps: good.steps.slice(0, 1) }).ok, false, "needs at least three steps");
  assert.equal(checkRecipe({ ...good, ingredients: [...good.ingredients, { name: "Chicken", qty: 200, unit: "g" }] }).ok, false, "vegetarian with chicken");
  assert.equal(checkRecipe({ ...good, tags: ["vegan"], ingredients: [...good.ingredients, { name: "Ghee", qty: 1, unit: "tbsp" }] }).ok, false, "vegan with ghee");
  assert.equal(slugify("Bisi Bele Bāth & Co."), "bisi-bele-bath-and-co");
});
