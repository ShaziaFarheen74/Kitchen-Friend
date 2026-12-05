import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { inputToLibrary } from "./schema";
import type { LibraryRecipe, Region } from "./types";

/*
 * The 19 recipes that shipped with the app are part of the library too, under the ids they
 * always had (favourites and cook history refer to those ids). This adds the library fields
 * they did not have: region, state, courses, tags, other names and a description.
 */
type Meta = { region: Region; state: string; courses: string[]; tags: string[]; altNames: string[]; description: string };

export const CATALOG_META: Record<string, Meta> = {
  alooRice: { region: "North", state: "Uttar Pradesh", courses: ["lunch", "dinner"], tags: ["everyday", "quick", "rice", "vegan"], altNames: ["Aloo Rice", "Aloo Fried Rice", "Potato Rice"], description: "Leftover rice tossed on a hot tawa with cumin potatoes, onion and tomato: a quick North Indian home lunch." },
  curdRice: { region: "South", state: "Tamil Nadu", courses: ["lunch", "dinner"], tags: ["everyday", "quick", "rice"], altNames: ["Curd Rice", "Thayir Sadam", "Daddojanam", "Mosaranna", "Dahi Chawal"], description: "Soft rice mixed with curd and finished with a mustard, curry leaf and chilli tadka. The cooling end to a South Indian meal." },
  palak: { region: "North", state: "Punjab", courses: ["lunch", "dinner"], tags: ["everyday", "healthy"], altNames: ["Palak Aloo", "Dahi Wale Palak Aloo", "Spinach Potato Curry"], description: "Potatoes and spinach cooked in a light curd gravy, a home-style North Indian sabzi for roti or rice." },
  cutlets: { region: "Other", state: "", courses: ["snack", "starter"], tags: ["quick", "fried"], altNames: ["Rice Cutlets", "Leftover Rice Cutlet", "Chawal Ke Cutlet"], description: "Leftover rice and potato shaped into patties and shallow-fried until crisp, served with chutney." },
  lemonRice: { region: "South", state: "Tamil Nadu", courses: ["lunch", "breakfast"], tags: ["everyday", "quick", "rice", "tiffin", "vegan"], altNames: ["Elumichai Sadam", "Chitranna", "Nimmakaya Pulihora", "Nimbu Chawal"], description: "Cooked rice tossed with a mustard, peanut and curry leaf tempering and plenty of lemon juice. A South Indian lunchbox favourite." },
  friedRice: { region: "East", state: "West Bengal", courses: ["lunch", "dinner"], tags: ["quick", "rice", "street-food", "vegan"], altNames: ["Veg Fried Rice", "Vegetable Fried Rice", "Indo-Chinese Fried Rice"], description: "Indo-Chinese fried rice the street-cart way: cold rice, crunchy vegetables, soy sauce and a very hot kadai." },
  karahi: { region: "North", state: "Punjab", courses: ["lunch", "dinner"], tags: ["chicken"], altNames: ["Chicken Karahi", "Chicken Kadai", "Kadai Chicken", "Lahori Karahi"], description: "Lahore's chicken karahi: chicken cooked fast on high heat with tomatoes, ginger, green chillies and black pepper, with no onions." },
  pbm: { region: "North", state: "Punjab", courses: ["lunch", "dinner"], tags: ["paneer", "festival"], altNames: ["Paneer Makhani", "Butter Paneer", "Paneer Makhanwala"], description: "Paneer in a smooth tomato, butter and cream gravy, the Punjabi restaurant classic made at home." },
  bhurji: { region: "North", state: "Punjab", courses: ["breakfast", "lunch", "dinner"], tags: ["everyday", "quick", "paneer"], altNames: ["Paneer Burji", "Scrambled Paneer"], description: "Crumbled paneer scrambled with onion, tomato and spices. Ready in minutes, eaten with roti, paratha or pav." },
  kadaiPaneer: { region: "North", state: "Punjab", courses: ["lunch", "dinner"], tags: ["paneer"], altNames: ["Kadhai Paneer", "Karahi Paneer"], description: "Paneer and capsicum in a thick tomato masala, flavoured with freshly crushed coriander seeds and dried red chillies." },
  dalParatha: { region: "North", state: "Punjab", courses: ["breakfast", "lunch"], tags: ["everyday", "bread", "lentils"], altNames: ["Leftover Dal Paratha", "Dal Ka Paratha"], description: "Leftover dal kneaded into atta and rolled into soft, spiced parathas. A North Indian way to waste nothing." },
  khichdi: { region: "West", state: "Gujarat", courses: ["lunch", "dinner"], tags: ["everyday", "healthy", "one-pot", "rice", "lentils"], altNames: ["Dal Khichdi", "Masala Khichdi", "Khichri", "Vaghareli Khichdi"], description: "Rice and moong dal cooked soft together with vegetables and a ghee tadka: Gujarati comfort food in one pot." },
  chapatiNoodles: { region: "Other", state: "", courses: ["snack", "lunch"], tags: ["quick", "bread"], altNames: ["Roti Noodles", "Chapati Chowmein", "Leftover Roti Noodles"], description: "Leftover chapatis cut into thin strips and stir-fried like Indo-Chinese noodles with vegetables and soy sauce." },
  chapatiRoll: { region: "East", state: "West Bengal", courses: ["snack", "lunch"], tags: ["quick", "street-food", "bread"], altNames: ["Kathi Roll", "Roti Roll", "Chapati Roll", "Frankie"], description: "A Kolkata-style kathi roll made at home: a chapati wrapped around spiced vegetables, onion and chutney." },
  alooTikki: { region: "North", state: "Delhi", courses: ["snack", "starter"], tags: ["street-food", "fried"], altNames: ["Aloo Tikkia", "Potato Tikki", "Aloo Patties"], description: "Crisp spiced potato patties from the chaat stalls of North India, eaten with green and tamarind chutney." },
  alooChaat: { region: "North", state: "Delhi", courses: ["snack"], tags: ["street-food", "quick"], altNames: ["Aloo Chat", "Dilli Aloo Chaat", "Potato Chaat"], description: "Delhi's fried potato cubes tossed with chaat masala, lemon and chutneys: tangy, spicy and crisp." },
  dosa: { region: "South", state: "Karnataka", courses: ["breakfast", "dinner"], tags: ["tiffin", "fermented", "rice", "lentils"], altNames: ["Masala Dosai", "Masale Dose", "Masala Dose", "Masala Dosha"], description: "A crisp fermented rice and urad dal crepe wrapped around spiced potato, served with sambar and coconut chutney." },
  thali: { region: "South", state: "Kerala", courses: ["lunch"], tags: ["fish", "rice"], altNames: ["Kerala Fish Curry Meals", "Meen Curry Meals", "Kerala Fish Curry Rice"], description: "A Kerala lunch plate: red fish curry soured with kudampuli, rice and simple sides." },
  biryani: { region: "South", state: "Telangana", courses: ["lunch", "dinner"], tags: ["chicken", "rice", "festival", "one-pot"], altNames: ["Sunday Chicken Biryani", "Family Chicken Biryani", "Easy Chicken Biryani"], description: "A simpler home chicken biryani for a family Sunday: marinated chicken layered with basmati rice, fried onions and saffron, in the Hyderabadi style." },
};

/** What to look for when finding a photograph, where the recipe's own name is too specific. */
const PHOTO_QUERY: Record<string, string> = {
  alooRice: "Aloo rice", curdRice: "Curd rice", palak: "Aloo palak", cutlets: "Vegetable cutlet", friedRice: "Vegetable fried rice", karahi: "Chicken karahi",
  khichdi: "Khichdi", chapatiRoll: "Kathi roll", thali: "Kerala fish curry", biryani: "Chicken biryani", dalParatha: "Paratha", chapatiNoodles: "Vegetable chow mein",
};

/** The bundled catalog as library records (curated and published). */
export function catalogAsLibrary(): LibraryRecipe[] {
  return Object.values(CATALOG_RECIPES).map((r) => {
    const m = CATALOG_META[r.id];
    const lib = inputToLibrary(
      {
        name: r.name, altNames: m.altNames, region: m.region, state: m.state, cuisine: r.cuisine,
        courses: m.courses as never, tags: m.tags as never, diet: r.diet, description: m.description,
        prepMin: r.prepMin, cookMin: r.cookMin, servings: r.servings, difficulty: r.difficulty,
        ingredients: r.ingredients, equipment: r.equipment, steps: r.steps, tips: r.tips, nutrition: r.nutrition,
        photoQuery: PHOTO_QUERY[r.id] ?? r.name, sources: [],
      },
      { id: r.id, origin: "curated", status: "published" },
    );
    return { ...lib, createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z" };
  });
}
