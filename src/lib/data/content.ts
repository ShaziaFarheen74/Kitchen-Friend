// Generated from the Claude Design prototype data (shazia-data.js). Safe to edit by hand.
import type { BadgeKey, SwapOption } from "@/lib/types";

export interface CatalogItem { name: string; cat: string; unit: string; qty: number | null; step: number }

export const PANTRY_CATS: [string, string][] = [
  [
    "recent",
    "Recent"
  ],
  [
    "veg",
    "Veg & fruit"
  ],
  [
    "grains",
    "Grains & pulses"
  ],
  [
    "dairy",
    "Dairy"
  ],
  [
    "spices",
    "Spices"
  ],
  [
    "meat",
    "Meat, fish & eggs"
  ],
  [
    "left",
    "Leftovers"
  ]
];

/** Tap-to-add pantry catalog. qty null = no quantity (spices are just "in stock"). */
export const PANTRY_CATALOG: CatalogItem[] = [
  {
    "name": "Potatoes",
    "cat": "veg",
    "unit": "",
    "qty": 2,
    "step": 1
  },
  {
    "name": "Tomatoes",
    "cat": "veg",
    "unit": "",
    "qty": 3,
    "step": 1
  },
  {
    "name": "Onion",
    "cat": "veg",
    "unit": "",
    "qty": 2,
    "step": 1
  },
  {
    "name": "Spinach",
    "cat": "veg",
    "unit": "bunch",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Capsicum",
    "cat": "veg",
    "unit": "",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Carrots",
    "cat": "veg",
    "unit": "",
    "qty": 2,
    "step": 1
  },
  {
    "name": "Peas",
    "cat": "veg",
    "unit": "cup",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Lemon",
    "cat": "veg",
    "unit": "",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Green chillies",
    "cat": "veg",
    "unit": "",
    "qty": 4,
    "step": 1
  },
  {
    "name": "Coriander",
    "cat": "veg",
    "unit": "bunch",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Rice",
    "cat": "grains",
    "unit": "cups",
    "qty": 2,
    "step": 1
  },
  {
    "name": "Atta",
    "cat": "grains",
    "unit": "cups",
    "qty": 3,
    "step": 1
  },
  {
    "name": "Toor dal",
    "cat": "grains",
    "unit": "cup",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Moong dal",
    "cat": "grains",
    "unit": "cup",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Chickpeas",
    "cat": "grains",
    "unit": "cup",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Poha",
    "cat": "grains",
    "unit": "cups",
    "qty": 2,
    "step": 1
  },
  {
    "name": "Besan",
    "cat": "grains",
    "unit": "cup",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Curd",
    "cat": "dairy",
    "unit": "cup",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Milk",
    "cat": "dairy",
    "unit": "L",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Paneer",
    "cat": "dairy",
    "unit": "g",
    "qty": 200,
    "step": 100
  },
  {
    "name": "Butter",
    "cat": "dairy",
    "unit": "tbsp",
    "qty": 4,
    "step": 1
  },
  {
    "name": "Ghee",
    "cat": "dairy",
    "unit": "tbsp",
    "qty": 6,
    "step": 1
  },
  {
    "name": "Cream",
    "cat": "dairy",
    "unit": "cup",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Cumin",
    "cat": "spices",
    "unit": "",
    "qty": null,
    "step": 1
  },
  {
    "name": "Turmeric",
    "cat": "spices",
    "unit": "",
    "qty": null,
    "step": 1
  },
  {
    "name": "Red chilli",
    "cat": "spices",
    "unit": "",
    "qty": null,
    "step": 1
  },
  {
    "name": "Garam masala",
    "cat": "spices",
    "unit": "",
    "qty": null,
    "step": 1
  },
  {
    "name": "Mustard seeds",
    "cat": "spices",
    "unit": "",
    "qty": null,
    "step": 1
  },
  {
    "name": "Curry leaves",
    "cat": "spices",
    "unit": "",
    "qty": null,
    "step": 1
  },
  {
    "name": "Hing",
    "cat": "spices",
    "unit": "",
    "qty": null,
    "step": 1
  },
  {
    "name": "Chicken",
    "cat": "meat",
    "unit": "g",
    "qty": 500,
    "step": 250
  },
  {
    "name": "Eggs",
    "cat": "meat",
    "unit": "",
    "qty": 4,
    "step": 1
  },
  {
    "name": "Fish",
    "cat": "meat",
    "unit": "g",
    "qty": 500,
    "step": 250
  },
  {
    "name": "Mutton",
    "cat": "meat",
    "unit": "g",
    "qty": 500,
    "step": 250
  },
  {
    "name": "Leftover rice",
    "cat": "left",
    "unit": "bowl",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Cooked dal",
    "cat": "left",
    "unit": "bowl",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Chapati",
    "cat": "left",
    "unit": "",
    "qty": 4,
    "step": 1
  },
  {
    "name": "Cooked sabzi",
    "cat": "left",
    "unit": "bowl",
    "qty": 1,
    "step": 1
  },
  {
    "name": "Boiled potatoes",
    "cat": "left",
    "unit": "",
    "qty": 3,
    "step": 1
  }
];

export const RECENT_ITEMS: string[] = [
  "Potatoes",
  "Onion",
  "Tomatoes",
  "Curd",
  "Rice",
  "Eggs",
  "Leftover rice",
  "Spinach"
];

export const BADGES: Record<BadgeKey, { label: string; icon: string; bg: string }> = {
  "best": {
    "label": "Best match for your pantry",
    "icon": "verified",
    "bg": "#FFB627"
  },
  "noshop": {
    "label": "No extra shopping",
    "icon": "shopping_bag",
    "bg": "#BFF0D8"
  },
  "expiring": {
    "label": "Uses what spoils first",
    "icon": "eco",
    "bg": "#FFD9C7"
  },
  "quick": {
    "label": "Quickest option",
    "icon": "bolt",
    "bg": "#E4D8FF"
  },
  "leftover": {
    "label": "Best leftover makeover",
    "icon": "recycling",
    "bg": "#E4D8FF"
  },
  "new": {
    "label": "Something new for you",
    "icon": "auto_awesome",
    "bg": "#FFD6E5"
  }
};

export const REFINE_OPTIONS: string[] = [
  "No extra ingredients",
  "Healthier",
  "Faster",
  "Less spicy",
  "More protein",
  "Budget-friendly",
  "Vegetarian",
  "Use everything"
];

/** Offline swap library. The AI route is used first; this is the fallback. */
export const SWAP_LIBRARY: Record<string, SwapOption[]> = {
  "cream": [
    {
      "name": "Cashew paste",
      "use": "2 tbsp soaked cashews, blended, for every ¼ cup cream",
      "effect": "Rich and silky, with a gentle nutty sweetness.",
      "warning": "Not suitable for nut allergies.",
      "closest": true
    },
    {
      "name": "Milk + butter",
      "use": "¼ cup full-fat milk + 1 tsp butter",
      "effect": "Lighter and a little thinner. Simmer for 2 minutes longer.",
      "warning": "Add it off the boil so it doesn't split.",
      "closest": false
    },
    {
      "name": "Whisked curd",
      "use": "3 tbsp thick curd, whisked smooth",
      "effect": "Tangier and lower in fat.",
      "warning": "Stir it in on low heat, or it will curdle.",
      "closest": false
    },
    {
      "name": "Malai",
      "use": "2 tbsp malai from boiled milk",
      "effect": "Very close to cream, with a homestyle taste.",
      "warning": "Only works if you have some saved.",
      "closest": false
    }
  ],
  "onion": [
    {
      "name": "Extra tomato + hing",
      "use": "1 more tomato + a pinch of hing",
      "effect": "A slightly tangier gravy with less sweetness.",
      "warning": "Cook the tomato down well.",
      "closest": true
    },
    {
      "name": "Cabbage",
      "use": "½ cup, finely chopped",
      "effect": "Adds the sweetness and body that onion gives.",
      "warning": "Sauté it until golden.",
      "closest": false
    },
    {
      "name": "Onion powder",
      "use": "1 tsp per onion",
      "effect": "The same flavour without the texture.",
      "warning": "Add it with the spices, not at the end.",
      "closest": false
    }
  ],
  "butter": [
    {
      "name": "Ghee",
      "use": "The same amount",
      "effect": "Nuttier and richer.",
      "warning": "None. It's a great swap.",
      "closest": true
    },
    {
      "name": "Oil + a little cream",
      "use": "1 tbsp oil + 1 tbsp cream for every 2 tbsp butter",
      "effect": "Less buttery aroma.",
      "warning": "Add the cream at the end.",
      "closest": false
    }
  ],
  "curd": [
    {
      "name": "Lemon + milk",
      "use": "1 cup milk + 1 tbsp lemon juice, rested for 10 min",
      "effect": "Tangy and a bit thinner.",
      "warning": "Use it within the hour.",
      "closest": true
    },
    {
      "name": "Tomato puree",
      "use": "½ cup",
      "effect": "Adds tang to gravies, but not creaminess.",
      "warning": "Doesn't work in raita or curd rice.",
      "closest": false
    }
  ]
};

export interface FixProblem { title: string; icon: string; message: string; steps: { title: string; detail: string }[]; startOverWhen: string | null }
/** Fix-my-dish problems. Text is used as an offline fallback and as grounding for the AI. */
export const FIX_PROBLEMS: Record<string, FixProblem> = {
  "salty": {
    "title": "Too salty",
    "icon": "grain",
    "message": "Too much salt is one of the easiest things to fix.",
    "steps": [
      {
        "title": "Add a raw potato",
        "detail": "Drop in a peeled, halved potato and simmer for 10 minutes. Remove it before serving."
      },
      {
        "title": "Dilute it",
        "detail": "Add a splash of water or unsalted stock, then simmer for a few minutes."
      },
      {
        "title": "Balance with creaminess",
        "detail": "Stir in a spoon of curd, cream, or coconut milk to soften the salt."
      },
      {
        "title": "Make more of it",
        "detail": "For very salty dishes, cook a second unsalted batch and mix the two."
      }
    ],
    "startOverWhen": null
  },
  "spicy": {
    "title": "Too spicy",
    "icon": "local_fire_department",
    "message": "Heat calms down with dairy, sweetness, and acid.",
    "steps": [
      {
        "title": "Add dairy",
        "detail": "Stir in curd, cream, or a little milk. Dairy tames chilli heat best."
      },
      {
        "title": "A pinch of sugar or jaggery",
        "detail": "A little sweetness balances the burn."
      },
      {
        "title": "A squeeze of lemon",
        "detail": "Acid brightens the dish and makes the heat feel lighter."
      },
      {
        "title": "Bulk it up",
        "detail": "Add more of the base, like boiled potato, tomato, or paneer."
      }
    ],
    "startOverWhen": null
  },
  "watery": {
    "title": "Too watery",
    "icon": "water_drop",
    "message": "You just need to cook off some liquid or thicken it.",
    "steps": [
      {
        "title": "Simmer uncovered",
        "detail": "Turn up the heat and let it bubble with the lid off for 5–10 minutes."
      },
      {
        "title": "Mash a little",
        "detail": "Mash some of the dal or potato into the gravy to thicken it."
      },
      {
        "title": "Add a thickener",
        "detail": "Stir in 1 tsp besan or cornflour mixed with water, then cook for 2 minutes."
      }
    ],
    "startOverWhen": null
  },
  "thick": {
    "title": "Too thick",
    "icon": "texture",
    "message": "This is the easiest fix of all.",
    "steps": [
      {
        "title": "Add hot water",
        "detail": "Add hot water a little at a time, stirring well."
      },
      {
        "title": "Re-season",
        "detail": "Taste after thinning and add a pinch of salt or spice if needed."
      },
      {
        "title": "Simmer briefly",
        "detail": "Let it bubble for 2 minutes so the flavours come back together."
      }
    ],
    "startOverWhen": null
  },
  "burnt": {
    "title": "Burnt",
    "icon": "whatshot",
    "message": "Act fast, and don't scrape the bottom.",
    "steps": [
      {
        "title": "Move it, don't stir",
        "detail": "Gently move the top part to a clean pan. Leave the burnt layer behind."
      },
      {
        "title": "Mask the smoky taste",
        "detail": "Add a little curd, tomato, or a pinch of sugar."
      },
      {
        "title": "Taste before serving",
        "detail": "If it still tastes bitter, use it as the base for a new dish."
      }
    ],
    "startOverWhen": "If it smells acrid all the way through, it can't be saved. Start fresh. Your pantry ideas are ready."
  },
  "bland": {
    "title": "Bland",
    "icon": "sentiment_neutral",
    "message": "Bland is the most fixable problem in the kitchen.",
    "steps": [
      {
        "title": "Salt first",
        "detail": "Add salt a pinch at a time. Most bland food is just under-salted."
      },
      {
        "title": "Add a tadka",
        "detail": "Heat ghee, crackle cumin and garlic, and pour it over the dish."
      },
      {
        "title": "Finish bright",
        "detail": "A squeeze of lemon and fresh coriander wake everything up."
      }
    ],
    "startOverWhen": null
  },
  "overcooked": {
    "title": "Overcooked",
    "icon": "timer_off",
    "message": "Let's change the dish rather than fight it.",
    "steps": [
      {
        "title": "Lean into it",
        "detail": "Mushy rice becomes khichdi, and soft vegetables can be mashed into a bharta."
      },
      {
        "title": "Add texture",
        "detail": "Top with roasted peanuts, sev, or crispy onions."
      },
      {
        "title": "Freshen it",
        "detail": "Add raw onion, tomato, and lemon for contrast."
      }
    ],
    "startOverWhen": null
  },
  "undercooked": {
    "title": "Undercooked",
    "icon": "hourglass_bottom",
    "message": "Good news: you can simply keep cooking.",
    "steps": [
      {
        "title": "Add a splash of water",
        "detail": "Add a little hot water so it doesn't stick."
      },
      {
        "title": "Cover and cook on low",
        "detail": "Lower the heat, cover, and cook for 5–10 more minutes."
      },
      {
        "title": "Check properly",
        "detail": "Potatoes should be soft right through. Chicken must have no pink and clear juices."
      }
    ],
    "startOverWhen": "Never serve undercooked chicken, eggs, or meat. Keep cooking until fully done."
  }
};

export interface LeftoverKind { key: string; name: string; icon: string; recipes: string[]; store: string[] }
export const LEFTOVERS: LeftoverKind[] = [
  {
    "key": "rice",
    "name": "Leftover rice",
    "icon": "rice_bowl",
    "recipes": [
      "cutlets",
      "friedRice",
      "lemonRice"
    ],
    "store": [
      "Cool it within an hour and refrigerate in a shallow box.",
      "Reheat it only once, until steaming hot all the way through.",
      "Eat it within 24 hours of cooking."
    ]
  },
  {
    "key": "dal",
    "name": "Cooked dal",
    "icon": "soup_kitchen",
    "recipes": [
      "dalParatha",
      "khichdi"
    ],
    "store": [
      "Refrigerate within 2 hours. It keeps for 2–3 days.",
      "Bring it to a boil before eating, with a splash of water."
    ]
  },
  {
    "key": "chapati",
    "name": "Chapati",
    "icon": "bakery_dining",
    "recipes": [
      "chapatiNoodles",
      "chapatiRoll"
    ],
    "store": [
      "Wrap in a cloth or foil and refrigerate. Keeps for 2 days.",
      "Warm on a hot tawa for 20 seconds a side."
    ]
  },
  {
    "key": "potato",
    "name": "Boiled potatoes",
    "icon": "egg_alt",
    "recipes": [
      "alooTikki",
      "alooChaat"
    ],
    "store": [
      "Keep covered in the fridge and use within 2 days.",
      "Fry or bake until hot right through."
    ]
  }
];

export const COOK_QUICK_QUESTIONS: [string, string][] = [
  [
    "How do I know it's done?",
    "Look for colour and smell: golden edges, oil starting to separate at the sides, and no raw smell."
  ],
  [
    "It's sticking to the pan",
    "Lower the heat, add a splash of water, and scrape gently. Those browned bits are flavour."
  ],
  [
    "Can I use less oil?",
    "Yes. Use a non-stick pan and add water a spoon at a time whenever it sticks."
  ],
  [
    "What can I skip?",
    "You can skip the garnish. A squeeze of lemon at the end will lift it just as well."
  ]
];
export const CHAT_STARTERS: string[] = [
  "I have two potatoes, leftover rice, tomatoes, onions and curd. I don't want to go shopping. What can I make?",
  "My dal is too salty",
  "I don't have cream for paneer butter masala",
  "Quick dinner in 15 minutes"
];
export const CHAT_FOLLOWUPS: string[] = [
  "Can I make something without oil?",
  "Give me a healthier option",
  "I don't have onions",
  "Can I make this in 15 minutes?",
  "Make it less spicy",
  "Suggest something for children",
  "Give me another option",
  "Can I use all my leftovers?"
];

export const EXPLORE_COLLECTIONS = [
  {
    "title": "Weeknight in 20",
    "count": "24 recipes",
    "photoKey": "friedrice",
    "recipeId": "alooRice",
    "cuisine": "North Indian"
  },
  {
    "title": "South Indian mornings",
    "count": "18 recipes",
    "photoKey": "dosa2",
    "recipeId": "dosa",
    "cuisine": "South Indian"
  },
  {
    "title": "Sunday family feasts",
    "count": "12 recipes",
    "photoKey": "biryani",
    "recipeId": "biryani",
    "cuisine": "Hyderabadi"
  },
  {
    "title": "Coastal comfort",
    "count": "15 recipes",
    "photoKey": "thali",
    "recipeId": "thali",
    "cuisine": "Kerala"
  }
];

export const COOKBOOK_TABS: [string, string][] = [
  [
    "fav",
    "Favourites"
  ],
  [
    "recent",
    "Recently cooked"
  ],
  [
    "quick",
    "Quick meals"
  ],
  [
    "family",
    "Family favourites"
  ],
  [
    "budget",
    "Budget meals"
  ],
  [
    "left",
    "Leftover recipes"
  ],
  [
    "mine",
    "My collections"
  ]
];
export const COOKBOOK_FIXED: Record<string, string[]> = {
  "family": [
    "biryani",
    "karahi",
    "thali"
  ],
  "left": [
    "cutlets",
    "friedRice",
    "dalParatha",
    "chapatiRoll"
  ],
  "budget": [
    "curdRice",
    "khichdi",
    "alooTikki",
    "dalParatha",
    "lemonRice"
  ],
  "mine": []
};

export const PREF_OPTIONS = {
  "cuisines": [
    "North Indian",
    "South Indian",
    "Pakistani",
    "Bengali",
    "Gujarati",
    "Indo-Chinese",
    "Continental"
  ],
  "diets": [
    "Vegetarian",
    "Non-veg",
    "Eggetarian",
    "Vegan"
  ],
  "allergies": [
    "Nuts",
    "Dairy",
    "Gluten",
    "Shellfish",
    "Soy"
  ],
  "skills": [
    "Beginner",
    "Home cook",
    "Confident"
  ],
  "times": [
    "15 min",
    "30 min",
    "45 min",
    "60+ min"
  ],
  "equipment": [
    "Pressure cooker",
    "Mixer grinder",
    "Tawa",
    "Kadai",
    "Oven",
    "Air fryer",
    "Microwave"
  ]
};

export const SPICE_LEVELS = ["Mild", "Gentle", "Medium", "Hot", "Fiery"];
