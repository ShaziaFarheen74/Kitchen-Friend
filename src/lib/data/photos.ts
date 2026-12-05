// Generated from the Claude Design prototype data (shazia-data.js). Safe to edit by hand.
/** Unsplash photo library from the design. AI-generated recipes pick one of these keys. */
export const PHOTOS = {
  "karahi": {
    "id": "photo-1708782340793-ec5f2159a689",
    "name": "Rimsha Noor",
    "user": "rimshaj123",
    "desc": "chicken karahi / rich red meat curry in a wok"
  },
  "curry": {
    "id": "photo-1708782344490-9026aaa5eec7",
    "name": "Rimsha Noor",
    "user": "rimshaj123",
    "desc": "chicken curry in a bowl (shows meat: not for vegetarian dishes)"
  },
  "tray": {
    "id": "photo-1603496987351-f84a3ba5ec85",
    "name": "Dr Muhammad Amer",
    "user": "drxyz",
    "desc": "paneer dish on a tray, dry stir-fry"
  },
  "tikka": {
    "id": "photo-1772730064951-89b427965dbc",
    "name": "Mohammad Fahim",
    "user": "dischef",
    "desc": "paneer tikka / butter masala, creamy orange gravy"
  },
  "pulao": {
    "id": "photo-1631515243349-e0cb75fb8d3a",
    "name": "Mario Raj",
    "user": "chefmariii",
    "desc": "pulao or fried rice with vegetables"
  },
  "friedrice": {
    "id": "photo-1697155406055-2db32d47ca07",
    "name": "Rashpal Singh",
    "user": "rashpalsingh",
    "desc": "tawa fried rice with potatoes, one-pan rice"
  },
  "platesrice": {
    "id": "photo-1563379091339-03b21ab4a4f8",
    "name": "Omkar Jadhav",
    "user": "jadhav24omkar",
    "desc": "plates of yellow rice (lemon rice, tamarind rice)"
  },
  "vegbowl": {
    "id": "photo-1631292784640-2b24be784d5d",
    "name": "Sushmita Chatterjee",
    "user": "sheclicks",
    "desc": "green vegetable bowl, spinach or palak dish"
  },
  "stove": {
    "id": "photo-1694579740719-0e601c5d2437",
    "name": "Raman",
    "user": "potofgold07",
    "desc": "pan on a stove, generic cooking"
  },
  "dals": {
    "id": "photo-1767114915989-c6ab3c8fc42e",
    "name": "Chetanya Sharma",
    "user": "chetanya_designs",
    "desc": "bowls of dal, curd rice, lentils, soups"
  },
  "samosa": {
    "id": "photo-1601050690597-df0568f70950",
    "name": "kabir cheema",
    "user": "kabircheema",
    "desc": "fried snacks: samosa, cutlets, pakoras, tikki"
  },
  "biryani": {
    "id": "photo-1589302168068-964664d93dc0",
    "name": "Shreyak Singh",
    "user": "shreyaksingh",
    "desc": "biryani, layered rice with meat"
  },
  "dosa": {
    "id": "photo-1694849789325-914b71ab4075",
    "name": "Zoshua Colah",
    "user": "zoshuacolah",
    "desc": "masala dosa with chutney"
  },
  "dosa2": {
    "id": "photo-1668236543090-82eba5ee5976",
    "name": "Paul",
    "user": "paul19977",
    "desc": "dosa breakfast spread"
  },
  "thali": {
    "id": "photo-1786227905994-235e1799292e",
    "name": "Suryagayathri C.K",
    "user": "suryagayathri",
    "desc": "full thali with fish curry, south Indian meal"
  },
  "steelbowl": {
    "id": "photo-1585937421612-70a008356fbe",
    "name": "Andy Hay",
    "user": "eastcoastkitchen",
    "desc": "khichdi or porridge in a steel bowl"
  },
  "spinach": {
    "id": "photo-1574316071802-0d684efa7bf5",
    "name": "Shutter Sphere Collective",
    "user": "shutterspherecollective",
    "desc": "fresh spinach leaves"
  },
  "greens": {
    "id": "photo-1616169775818-9f7115b8821e",
    "name": "micheile henderson",
    "user": "micheile",
    "desc": "fresh herbs, coriander, leafy greens"
  },
  "market": {
    "id": "photo-1761567523932-6c461c249729",
    "name": "Urja Bhatt",
    "user": "urjabhatt",
    "desc": "fresh vegetables at a market (ingredients, not a dish)"
  },
  "grill": {
    "id": "photo-1555939594-58d7cb561ad1",
    "name": "Victoria Shes",
    "user": "victoriakosmo",
    "desc": "grilled or pan-fried patties, kebabs, tikki"
  },
  "chickenplate": {
    "id": "photo-1697155406147-7d640cbba0e7",
    "name": "Rashpal Singh",
    "user": "rashpalsingh",
    "desc": "chicken plate, rolls, wraps, kathi roll"
  },
  "spread": {
    "id": "photo-1728910156510-77488f19b152",
    "name": "Perspective Studio",
    "user": "perspectievstudio",
    "desc": "noodles, Indo-Chinese, mixed spread"
  },
  "southmeal": {
    "id": "photo-1625398407796-82650a8c135f",
    "name": "Saktheeswaran Govindarajan",
    "user": "saktheeswaran_g",
    "desc": "paratha, chaat, flatbread meal"
  }
} as const;

export type PhotoKey = keyof typeof PHOTOS;
export const PHOTO_KEYS = Object.keys(PHOTOS) as PhotoKey[];

export interface PhotoRef { src: string; credit: string; href: string }

/**
 * Stock pictures that show no particular dish (a market, a stove, fresh greens). Only these are
 * ever shown by key: a dish shows its own photograph or a plain placeholder, never a stock
 * picture of some other dish.
 */
export const SCENE_PHOTOS = new Set(["market", "stove", "spinach", "greens"]);

export function photo(key: string | null | undefined, w = 800): PhotoRef | null {
  if (!key || !(key in PHOTOS) || !SCENE_PHOTOS.has(key)) return null;
  const p = PHOTOS[key as PhotoKey];
  return {
    src: `https://images.unsplash.com/${p.id}?auto=format&fit=crop&w=${w}&q=70`,
    credit: `Photo by ${p.name} on Unsplash`,
    href: `https://unsplash.com/@${p.user}?utm_source=shazia_kitchen_friend&utm_medium=referral`,
  };
}
