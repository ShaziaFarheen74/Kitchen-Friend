// Started from the Claude Design prototype data (shazia-data.js). Safe to edit by hand.
import type { Recipe, RecipeImage } from "@/lib/types";
import CATALOG_IMAGES from "./catalog-images.json";

/** The recipes built into the app (they also work with no connection). Quantities are for `servings` (4) people. */
const BUILT_IN: Record<string, Recipe> = {
  "alooRice": {
    "id": "alooRice",
    "name": "Tawa Aloo Rice",
    "photoKey": "",
    "cuisine": "North Indian",
    "diet": "veg",
    "prepMin": 5,
    "cookMin": 15,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 410,
      "protein": 9,
      "carbs": 68,
      "fat": 11
    },
    "ingredients": [
      {
        "name": "Leftover rice",
        "qty": 2,
        "unit": "bowls"
      },
      {
        "name": "Potatoes",
        "qty": 2,
        "unit": ""
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Tomato",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Cumin seeds",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Turmeric",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Lemon",
        "qty": 0.5,
        "unit": ""
      }
    ],
    "equipment": [
      "Tawa or kadai",
      "Knife & board"
    ],
    "tips": [
      "Use cold rice and fluff it with a fork first, so it fries instead of clumping.",
      "Dice the potatoes small (about 1 cm) so they cook in 8 minutes."
    ],
    "why": "It uses your leftover rice, potatoes, onion, and tomato, so there's nothing to buy. Ready in 20 minutes in one pan.",
    "steps": [
      {
        "text": "Dice the potatoes into small cubes so they cook quickly.",
        "timerSec": 0,
        "uses": [
          "Potatoes · 2"
        ]
      },
      {
        "text": "Heat 1 tbsp oil, crackle the cumin, then soften the onion.",
        "timerSec": 120,
        "uses": [
          "Cumin · 1 tsp",
          "Onion · 1"
        ]
      },
      {
        "text": "Add the potatoes and turmeric. Cover and cook until tender.",
        "timerSec": 480,
        "uses": [
          "Turmeric · ½ tsp"
        ]
      },
      {
        "text": "Stir in the tomato, then the rice. Toss on high heat.",
        "timerSec": 180,
        "uses": [
          "Tomato · 1",
          "Rice · 2 bowls"
        ]
      },
      {
        "text": "Finish with a squeeze of lemon and serve hot.",
        "timerSec": 0,
        "uses": [
          "Lemon · ½"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "curdRice": {
    "id": "curdRice",
    "name": "Tadka Curd Rice",
    "photoKey": "",
    "cuisine": "South Indian",
    "diet": "veg",
    "prepMin": 5,
    "cookMin": 5,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 320,
      "protein": 11,
      "carbs": 52,
      "fat": 8
    },
    "ingredients": [
      {
        "name": "Leftover rice",
        "qty": 1.5,
        "unit": "bowls"
      },
      {
        "name": "Curd",
        "qty": 1,
        "unit": "cup"
      },
      {
        "name": "Mustard seeds",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Green chilli",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Salt",
        "qty": 0.5,
        "unit": "tsp"
      }
    ],
    "equipment": [
      "Small pan",
      "Mixing bowl"
    ],
    "tips": [
      "Cool the rice before adding curd so it stays creamy, not sour.",
      "No curry leaves? A pinch of hing works too."
    ],
    "why": "Your quickest option: 10 minutes, with only a 1-minute tadka on the stove. Cooling and gentle on the stomach.",
    "steps": [
      {
        "text": "Mash the rice lightly and mix in the curd and salt.",
        "timerSec": 0,
        "uses": [
          "Rice · 1½ bowls",
          "Curd · 1 cup"
        ]
      },
      {
        "text": "Heat 1 tsp oil. Crackle the mustard seeds with the chilli.",
        "timerSec": 60,
        "uses": [
          "Mustard · 1 tsp",
          "Chilli · 1"
        ]
      },
      {
        "text": "Pour the tadka over the rice and mix gently.",
        "timerSec": 0,
        "uses": []
      },
      {
        "text": "Rest for 5 minutes, then serve cool.",
        "timerSec": 300,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "palak": {
    "id": "palak",
    "name": "Dahi Palak Aloo",
    "photoKey": "",
    "cuisine": "North Indian",
    "diet": "veg",
    "prepMin": 10,
    "cookMin": 20,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 260,
      "protein": 9,
      "carbs": 30,
      "fat": 12
    },
    "ingredients": [
      {
        "name": "Spinach",
        "qty": 1,
        "unit": "bunch"
      },
      {
        "name": "Potatoes",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Curd",
        "qty": 0.5,
        "unit": "cup"
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Garlic",
        "qty": 4,
        "unit": "cloves"
      },
      {
        "name": "Cumin seeds",
        "qty": 1,
        "unit": "tsp"
      }
    ],
    "equipment": [
      "Kadai",
      "Mixer grinder"
    ],
    "tips": [
      "Blanch spinach for just 1 minute to keep it bright green.",
      "Add the whisked curd off the heat so it doesn't split."
    ],
    "why": "Your spinach needs using today. This turns the whole bunch into a creamy, comforting side.",
    "steps": [
      {
        "text": "Blanch the spinach for 1 minute, then blend it smooth.",
        "timerSec": 60,
        "uses": [
          "Spinach · 1 bunch"
        ]
      },
      {
        "text": "Fry the cumin and onion until golden.",
        "timerSec": 240,
        "uses": [
          "Onion · 1",
          "Cumin · 1 tsp"
        ]
      },
      {
        "text": "Add the diced potato and cook until soft.",
        "timerSec": 600,
        "uses": [
          "Potato · 1"
        ]
      },
      {
        "text": "Stir in the spinach, then the whisked curd off the heat.",
        "timerSec": 120,
        "uses": [
          "Curd · ½ cup"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "cutlets": {
    "id": "cutlets",
    "name": "Crispy Rice Cutlets",
    "photoKey": "",
    "cuisine": "Street style",
    "diet": "veg",
    "prepMin": 15,
    "cookMin": 15,
    "difficulty": "Medium",
    "servings": 4,
    "nutrition": {
      "kcal": 350,
      "protein": 8,
      "carbs": 54,
      "fat": 12
    },
    "ingredients": [
      {
        "name": "Leftover rice",
        "qty": 1,
        "unit": "bowl"
      },
      {
        "name": "Potatoes",
        "qty": 2,
        "unit": ""
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Besan",
        "qty": 3,
        "unit": "tbsp"
      },
      {
        "name": "Green chilli",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Oil",
        "qty": 3,
        "unit": "tbsp"
      }
    ],
    "equipment": [
      "Non-stick pan",
      "Mixing bowl"
    ],
    "tips": [
      "Chill the shaped cutlets for 10 minutes so they hold together.",
      "No besan? Use 2 tbsp atta or bread crumbs."
    ],
    "why": "The best use of leftovers: rice and potatoes become crunchy cutlets that kids love.",
    "steps": [
      {
        "text": "Mash the boiled potatoes with the rice until it holds together.",
        "timerSec": 0,
        "uses": [
          "Rice · 1 bowl",
          "Potatoes · 2"
        ]
      },
      {
        "text": "Mix in the onion, chilli, besan, and salt. Shape 8 cutlets.",
        "timerSec": 0,
        "uses": [
          "Besan · 3 tbsp"
        ]
      },
      {
        "text": "Shallow-fry on medium heat until golden on both sides.",
        "timerSec": 360,
        "uses": [
          "Oil · 3 tbsp"
        ]
      },
      {
        "text": "Drain on paper and serve with chutney or ketchup.",
        "timerSec": 0,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "lemonRice": {
    "id": "lemonRice",
    "name": "Lemon Rice",
    "photoKey": "",
    "cuisine": "South Indian",
    "diet": "veg",
    "prepMin": 5,
    "cookMin": 10,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 340,
      "protein": 7,
      "carbs": 58,
      "fat": 9
    },
    "ingredients": [
      {
        "name": "Leftover rice",
        "qty": 2,
        "unit": "bowls"
      },
      {
        "name": "Lemon",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Mustard seeds",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Turmeric",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Peanuts",
        "qty": 2,
        "unit": "tbsp"
      }
    ],
    "equipment": [
      "Kadai"
    ],
    "tips": [
      "Add the lemon juice off the heat so it stays fresh and bright."
    ],
    "why": "Bright and tangy, and done in 15 minutes. Leftover rice works better than fresh here.",
    "steps": [
      {
        "text": "Heat oil and crackle the mustard seeds and peanuts.",
        "timerSec": 90,
        "uses": [
          "Mustard · 1 tsp",
          "Peanuts · 2 tbsp"
        ]
      },
      {
        "text": "Add the turmeric, then the rice. Toss well.",
        "timerSec": 120,
        "uses": [
          "Turmeric · ½ tsp",
          "Rice · 2 bowls"
        ]
      },
      {
        "text": "Turn off the heat and squeeze in the lemon.",
        "timerSec": 0,
        "uses": [
          "Lemon · 1"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "friedRice": {
    "id": "friedRice",
    "name": "Desi Veg Fried Rice",
    "photoKey": "",
    "cuisine": "Indo-Chinese",
    "diet": "veg",
    "prepMin": 10,
    "cookMin": 10,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 380,
      "protein": 8,
      "carbs": 62,
      "fat": 10
    },
    "ingredients": [
      {
        "name": "Leftover rice",
        "qty": 2,
        "unit": "bowls"
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Tomato",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Potatoes",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Soy sauce",
        "qty": 1,
        "unit": "tbsp"
      }
    ],
    "equipment": [
      "Wok or kadai"
    ],
    "tips": [
      "Keep the heat high and the rice moving."
    ],
    "why": "A quick change of flavour that clears out your vegetables.",
    "steps": [
      {
        "text": "Stir-fry the onion and diced potato on high heat.",
        "timerSec": 180,
        "uses": [
          "Onion · 1",
          "Potato · 1"
        ]
      },
      {
        "text": "Add the rice and soy sauce. Toss for 2 minutes.",
        "timerSec": 120,
        "uses": [
          "Rice · 2 bowls",
          "Soy · 1 tbsp"
        ]
      },
      {
        "text": "Finish with black pepper and serve.",
        "timerSec": 0,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "karahi": {
    "id": "karahi",
    "name": "Lahori Chicken Karahi",
    "photoKey": "",
    "cuisine": "Pakistani",
    "diet": "nonveg",
    "prepMin": 10,
    "cookMin": 25,
    "difficulty": "Medium",
    "servings": 4,
    "nutrition": {
      "kcal": 520,
      "protein": 38,
      "carbs": 10,
      "fat": 34
    },
    "ingredients": [
      {
        "name": "Chicken, bone-in",
        "qty": 1,
        "unit": "kg"
      },
      {
        "name": "Tomatoes",
        "qty": 4,
        "unit": ""
      },
      {
        "name": "Ginger",
        "qty": 30,
        "unit": "g"
      },
      {
        "name": "Garlic",
        "qty": 8,
        "unit": "cloves"
      },
      {
        "name": "Green chillies",
        "qty": 4,
        "unit": ""
      },
      {
        "name": "Ghee",
        "qty": 3,
        "unit": "tbsp"
      }
    ],
    "equipment": [
      "Karahi or wok"
    ],
    "tips": [
      "Pat the chicken dry so it sears instead of steaming.",
      "Cook until the oil separates; that's the sign it's ready."
    ],
    "why": "A weekend favourite from Shazia's family.",
    "steps": [
      {
        "text": "Heat the ghee in the karahi until it shimmers.",
        "timerSec": 120,
        "uses": [
          "Ghee · 3 tbsp"
        ]
      },
      {
        "text": "Sear the chicken with garlic and ginger until golden.",
        "timerSec": 480,
        "uses": [
          "Chicken · 1 kg"
        ]
      },
      {
        "text": "Add the tomatoes, cover, and let them soften.",
        "timerSec": 300,
        "uses": [
          "Tomatoes · 4"
        ]
      },
      {
        "text": "Cook uncovered until the oil separates. Add the chillies.",
        "timerSec": 600,
        "uses": [
          "Green chillies · 4"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "pbm": {
    "id": "pbm",
    "name": "Paneer Butter Masala",
    "photoKey": "",
    "cuisine": "North Indian",
    "diet": "veg",
    "prepMin": 10,
    "cookMin": 25,
    "difficulty": "Medium",
    "servings": 4,
    "nutrition": {
      "kcal": 460,
      "protein": 18,
      "carbs": 16,
      "fat": 36
    },
    "ingredients": [
      {
        "name": "Paneer",
        "qty": 200,
        "unit": "g"
      },
      {
        "name": "Tomatoes",
        "qty": 4,
        "unit": ""
      },
      {
        "name": "Butter",
        "qty": 2,
        "unit": "tbsp"
      },
      {
        "name": "Cream",
        "qty": 0.25,
        "unit": "cup"
      },
      {
        "name": "Kasuri methi",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Garam masala",
        "qty": 0.5,
        "unit": "tsp"
      }
    ],
    "equipment": [
      "Kadai",
      "Mixer grinder"
    ],
    "tips": [
      "Soak the paneer in hot water for 10 minutes to keep it soft.",
      "Crush the kasuri methi between your palms before adding it."
    ],
    "why": "Your dinner plan, adapted to what you have.",
    "steps": [
      {
        "text": "Cook the tomatoes in butter until soft, then blend smooth.",
        "timerSec": 480,
        "uses": [
          "Tomatoes · 4",
          "Butter · 2 tbsp"
        ]
      },
      {
        "text": "Simmer the puree with garam masala until thick.",
        "timerSec": 360,
        "uses": [
          "Garam masala · ½ tsp"
        ]
      },
      {
        "text": "Stir in the cream and kasuri methi on low heat.",
        "timerSec": 120,
        "uses": [
          "Cream · ¼ cup",
          "Kasuri methi · 1 tsp"
        ]
      },
      {
        "text": "Add the paneer cubes and simmer for 3 minutes.",
        "timerSec": 180,
        "uses": [
          "Paneer · 200 g"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "bhurji": {
    "id": "bhurji",
    "name": "Paneer Bhurji",
    "photoKey": "",
    "cuisine": "North Indian",
    "diet": "veg",
    "prepMin": 5,
    "cookMin": 10,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 380,
      "protein": 20,
      "carbs": 10,
      "fat": 28
    },
    "ingredients": [
      {
        "name": "Paneer",
        "qty": 200,
        "unit": "g"
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Tomatoes",
        "qty": 2,
        "unit": ""
      },
      {
        "name": "Turmeric",
        "qty": 0.5,
        "unit": "tsp"
      }
    ],
    "equipment": [
      "Kadai"
    ],
    "tips": [
      "Crumble the paneer by hand for the best texture."
    ],
    "why": "No cream needed, and ready in 15 minutes.",
    "steps": [
      {
        "text": "Sauté the onion until soft.",
        "timerSec": 180,
        "uses": [
          "Onion · 1"
        ]
      },
      {
        "text": "Add the tomatoes and turmeric, and cook down.",
        "timerSec": 240,
        "uses": [
          "Tomatoes · 2"
        ]
      },
      {
        "text": "Crumble in the paneer and toss for 2 minutes.",
        "timerSec": 120,
        "uses": [
          "Paneer · 200 g"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "kadaiPaneer": {
    "id": "kadaiPaneer",
    "name": "Kadai Paneer",
    "photoKey": "",
    "cuisine": "North Indian",
    "diet": "veg",
    "prepMin": 15,
    "cookMin": 25,
    "difficulty": "Medium",
    "servings": 4,
    "nutrition": {
      "kcal": 420,
      "protein": 18,
      "carbs": 14,
      "fat": 30
    },
    "ingredients": [
      {
        "name": "Paneer",
        "qty": 250,
        "unit": "g",
        "note": "cut into cubes"
      },
      {
        "name": "Capsicum",
        "qty": 2,
        "unit": "",
        "note": "cut into cubes"
      },
      {
        "name": "Onion",
        "qty": 2,
        "unit": "",
        "note": "one finely chopped, one cut into cubes"
      },
      {
        "name": "Tomatoes",
        "qty": 4,
        "unit": "",
        "note": "finely chopped or pureed"
      },
      {
        "name": "Ginger-garlic paste",
        "qty": 1,
        "unit": "tbsp"
      },
      {
        "name": "Coriander seeds",
        "qty": 1,
        "unit": "tbsp"
      },
      {
        "name": "Dried red chillies",
        "qty": 3,
        "unit": ""
      },
      {
        "name": "Turmeric",
        "qty": 0.25,
        "unit": "tsp"
      },
      {
        "name": "Garam masala",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Kasuri methi",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Oil",
        "qty": 3,
        "unit": "tbsp"
      },
      {
        "name": "Coriander",
        "qty": 2,
        "unit": "tbsp",
        "note": "chopped"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Kadai"
    ],
    "tips": [
      "Keep the capsicum slightly crunchy.",
      "Freshly crushed coriander seeds and chillies are what give kadai paneer its flavour; do not swap in fine powder."
    ],
    "why": "A no-cream paneer dish with bold, smoky flavour.",
    "steps": [
      {
        "text": "Dry-roast the coriander seeds and dried red chillies in the kadai on low heat until fragrant, then crush them coarsely. This is the kadai masala.",
        "timerSec": 120,
        "uses": [
          "Coriander seeds · 1 tbsp",
          "Dried red chillies · 3"
        ]
      },
      {
        "text": "Heat the oil in the kadai. Cook the finely chopped onion until golden, then add the ginger-garlic paste and cook until its raw smell goes.",
        "timerSec": 360,
        "uses": [
          "Oil · 3 tbsp",
          "Onion · 1",
          "Ginger-garlic paste · 1 tbsp"
        ]
      },
      {
        "text": "Add the tomatoes, turmeric, salt and the crushed kadai masala. Cook, stirring often, until the mixture is thick and oil shows at the edges.",
        "timerSec": 480,
        "uses": [
          "Tomatoes · 4",
          "Turmeric · ¼ tsp"
        ]
      },
      {
        "text": "Add the cubed onion and capsicum and cook on high heat for two to three minutes, so they stay slightly crunchy.",
        "timerSec": 180,
        "uses": [
          "Onion · 1",
          "Capsicum · 2"
        ]
      },
      {
        "text": "Add the paneer, garam masala and crushed kasuri methi. Toss gently for two minutes until the paneer is hot and coated.",
        "timerSec": 120,
        "uses": [
          "Paneer · 250 g",
          "Garam masala · ½ tsp",
          "Kasuri methi · 1 tsp"
        ]
      },
      {
        "text": "Scatter the coriander over the top and serve hot with roti or naan.",
        "timerSec": 0,
        "uses": [
          "Coriander · 2 tbsp"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "dalParatha": {
    "id": "dalParatha",
    "name": "Dal Paratha",
    "photoKey": "",
    "cuisine": "North Indian",
    "diet": "veg",
    "prepMin": 20,
    "cookMin": 20,
    "difficulty": "Medium",
    "servings": 4,
    "nutrition": {
      "kcal": 310,
      "protein": 11,
      "carbs": 46,
      "fat": 9
    },
    "ingredients": [
      {
        "name": "Cooked dal",
        "qty": 1,
        "unit": "cup",
        "note": "thick"
      },
      {
        "name": "Atta",
        "qty": 2,
        "unit": "cups"
      },
      {
        "name": "Ajwain",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Turmeric",
        "qty": 0.25,
        "unit": "tsp"
      },
      {
        "name": "Red chilli powder",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Green chilli",
        "qty": 1,
        "unit": "",
        "note": "finely chopped"
      },
      {
        "name": "Coriander",
        "qty": 2,
        "unit": "tbsp",
        "note": "chopped"
      },
      {
        "name": "Ghee",
        "qty": 3,
        "unit": "tbsp"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Tawa",
      "Rolling pin"
    ],
    "tips": [
      "Use thick dal. If it's runny, cook it down first.",
      "Rested dough rolls out without springing back."
    ],
    "why": "Turns leftover dal into soft, protein-rich parathas.",
    "steps": [
      {
        "text": "Put the atta in a wide bowl with the ajwain, turmeric, chilli powder, green chilli, coriander and a little salt. Go easy on the salt: the dal is already seasoned.",
        "timerSec": 0,
        "uses": [
          "Atta · 2 cups",
          "Ajwain · ½ tsp",
          "Turmeric · ¼ tsp"
        ]
      },
      {
        "text": "Add the cooked dal and knead into a soft, smooth dough. Add water a spoonful at a time only if the dough is too dry. Cover and rest it.",
        "timerSec": 600,
        "uses": [
          "Cooked dal · 1 cup"
        ]
      },
      {
        "text": "Divide the dough into 8 balls. Dust one with dry atta and roll it out into a round about 15 cm across.",
        "timerSec": 0,
        "uses": []
      },
      {
        "text": "Place the paratha on a hot tawa over medium heat. When small bubbles appear, flip it and spread a little ghee on top.",
        "timerSec": 60,
        "uses": [
          "Ghee · 3 tbsp"
        ]
      },
      {
        "text": "Flip again, spread ghee on the second side and press the edges with a spatula until both sides have golden-brown spots. Repeat with the rest of the dough.",
        "timerSec": 60,
        "uses": []
      },
      {
        "text": "Serve the parathas hot with curd and pickle.",
        "timerSec": 0,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "khichdi": {
    "id": "khichdi",
    "name": "Masala Dal Khichdi",
    "photoKey": "",
    "cuisine": "Gujarati",
    "diet": "veg",
    "prepMin": 10,
    "cookMin": 20,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 330,
      "protein": 13,
      "carbs": 50,
      "fat": 8
    },
    "ingredients": [
      {
        "name": "Cooked dal",
        "qty": 1,
        "unit": "cup"
      },
      {
        "name": "Rice",
        "qty": 0.75,
        "unit": "cup"
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": "",
        "note": "chopped"
      },
      {
        "name": "Tomato",
        "qty": 1,
        "unit": "",
        "note": "chopped"
      },
      {
        "name": "Ginger",
        "qty": 1,
        "unit": "inch",
        "note": "grated"
      },
      {
        "name": "Green chilli",
        "qty": 1,
        "unit": "",
        "note": "slit"
      },
      {
        "name": "Turmeric",
        "qty": 0.25,
        "unit": "tsp"
      },
      {
        "name": "Cumin seeds",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Hing",
        "qty": 1,
        "unit": "pinch"
      },
      {
        "name": "Ghee",
        "qty": 2,
        "unit": "tbsp"
      },
      {
        "name": "Coriander",
        "qty": 2,
        "unit": "tbsp",
        "note": "chopped"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Pressure cooker",
      "Small pan"
    ],
    "tips": [
      "Finish with a spoon of ghee on top.",
      "Khichdi thickens as it sits; loosen leftovers with hot water when reheating."
    ],
    "why": "A comforting one-pot meal from your leftover dal.",
    "steps": [
      {
        "text": "Wash the rice until the water runs clear and soak it while you chop the vegetables.",
        "timerSec": 600,
        "uses": [
          "Rice · ¾ cup"
        ]
      },
      {
        "text": "Heat 1 tbsp of the ghee in a pressure cooker. Cook the onion, ginger and green chilli until soft, then add the tomato and turmeric and cook until pulpy.",
        "timerSec": 300,
        "uses": [
          "Ghee · 1 tbsp",
          "Onion · 1",
          "Tomato · 1",
          "Ginger · 1 inch"
        ]
      },
      {
        "text": "Drain the rice and add it with the cooked dal, 3 cups of water and salt. Stir well, scraping the bottom of the cooker.",
        "timerSec": 0,
        "uses": [
          "Cooked dal · 1 cup"
        ]
      },
      {
        "text": "Close the lid and pressure-cook on medium heat for 3 whistles. Let the pressure drop on its own, then stir. Add a little hot water if you like it looser.",
        "timerSec": 720,
        "uses": []
      },
      {
        "text": "Heat the remaining ghee in a small pan. Add the cumin seeds and hing, and when the cumin crackles pour the tadka over the khichdi.",
        "timerSec": 60,
        "uses": [
          "Ghee · 1 tbsp",
          "Cumin seeds · 1 tsp",
          "Hing · 1 pinch"
        ]
      },
      {
        "text": "Scatter the coriander on top and serve hot with curd, papad or pickle.",
        "timerSec": 0,
        "uses": [
          "Coriander · 2 tbsp"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "chapatiNoodles": {
    "id": "chapatiNoodles",
    "name": "Chapati Noodles",
    "photoKey": "",
    "cuisine": "Indo-Chinese",
    "diet": "veg",
    "prepMin": 10,
    "cookMin": 10,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 300,
      "protein": 8,
      "carbs": 44,
      "fat": 10
    },
    "ingredients": [
      {
        "name": "Chapati",
        "qty": 6,
        "unit": ""
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": "",
        "note": "thinly sliced"
      },
      {
        "name": "Capsicum",
        "qty": 1,
        "unit": "",
        "note": "cut into thin strips"
      },
      {
        "name": "Carrot",
        "qty": 1,
        "unit": "",
        "note": "cut into thin strips"
      },
      {
        "name": "Cabbage",
        "qty": 1,
        "unit": "cup",
        "note": "shredded"
      },
      {
        "name": "Garlic",
        "qty": 4,
        "unit": "cloves",
        "note": "finely chopped"
      },
      {
        "name": "Soy sauce",
        "qty": 1,
        "unit": "tbsp"
      },
      {
        "name": "Tomato ketchup",
        "qty": 1,
        "unit": "tbsp"
      },
      {
        "name": "Vinegar",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Black pepper",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Oil",
        "qty": 2,
        "unit": "tbsp"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Kadai"
    ],
    "tips": [
      "Roll the chapatis and slice them thinly, like noodles.",
      "Day-old chapatis work better than fresh ones: they are drier and do not clump."
    ],
    "why": "Kids think it's takeaway.",
    "steps": [
      {
        "text": "Stack the chapatis, roll them up tightly and slice across into thin strips. Shake the strips loose so they look like noodles.",
        "timerSec": 0,
        "uses": [
          "Chapati · 6"
        ]
      },
      {
        "text": "Heat the oil in a kadai on high heat. Add the garlic and stir for a few seconds until fragrant, then add the onion and cook until it starts to soften.",
        "timerSec": 60,
        "uses": [
          "Oil · 2 tbsp",
          "Garlic · 4 cloves",
          "Onion · 1"
        ]
      },
      {
        "text": "Add the carrot, capsicum and cabbage. Stir-fry on high heat until the vegetables are cooked but still crunchy.",
        "timerSec": 180,
        "uses": [
          "Carrot · 1",
          "Capsicum · 1",
          "Cabbage · 1 cup"
        ]
      },
      {
        "text": "Add the soy sauce, ketchup, vinegar, pepper and a little salt, and stir to coat the vegetables.",
        "timerSec": 0,
        "uses": [
          "Soy sauce · 1 tbsp",
          "Tomato ketchup · 1 tbsp",
          "Vinegar · 1 tsp"
        ]
      },
      {
        "text": "Add the chapati strips and toss for a minute or two until they are hot and coated with the sauce. Serve immediately.",
        "timerSec": 90,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "chapatiRoll": {
    "id": "chapatiRoll",
    "name": "Chapati Kathi Roll",
    "photoKey": "",
    "cuisine": "Street style",
    "diet": "veg",
    "prepMin": 10,
    "cookMin": 8,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 320,
      "protein": 10,
      "carbs": 40,
      "fat": 12
    },
    "ingredients": [
      {
        "name": "Chapati",
        "qty": 4,
        "unit": ""
      },
      {
        "name": "Cooked sabzi",
        "qty": 2,
        "unit": "cups"
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": "",
        "note": "thinly sliced"
      },
      {
        "name": "Lemon",
        "qty": 0.5,
        "unit": ""
      },
      {
        "name": "Chaat masala",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Green chutney",
        "qty": 4,
        "unit": "tbsp"
      },
      {
        "name": "Butter",
        "qty": 1,
        "unit": "tbsp"
      },
      {
        "name": "Coriander",
        "qty": 2,
        "unit": "tbsp",
        "note": "chopped"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Tawa",
      "Pan"
    ],
    "tips": [
      "Warm the chapati first so it rolls without cracking.",
      "Dry sabzis such as aloo, paneer bhurji or mixed vegetables work best."
    ],
    "why": "Lunchbox-ready in 15 minutes.",
    "steps": [
      {
        "text": "Toss the sliced onion with the lemon juice, chaat masala and a pinch of salt. Set it aside to soften slightly.",
        "timerSec": 0,
        "uses": [
          "Onion · 1",
          "Lemon · ½",
          "Chaat masala · 1 tsp"
        ]
      },
      {
        "text": "Warm the sabzi in a pan until hot all the way through. If it is wet, cook it for a few minutes until thick, so the roll does not turn soggy.",
        "timerSec": 180,
        "uses": [
          "Cooked sabzi · 2 cups"
        ]
      },
      {
        "text": "Heat a tawa on medium heat. Warm each chapati with a little butter for about 30 seconds a side, until soft and lightly spotted.",
        "timerSec": 120,
        "uses": [
          "Chapati · 4",
          "Butter · 1 tbsp"
        ]
      },
      {
        "text": "Spread a tablespoon of green chutney down the centre of each chapati. Add a line of hot sabzi, then some of the onion and coriander.",
        "timerSec": 0,
        "uses": [
          "Green chutney · 4 tbsp",
          "Coriander · 2 tbsp"
        ]
      },
      {
        "text": "Fold the bottom edge up, then roll tightly from one side. Wrap the lower half in paper or foil and serve at once.",
        "timerSec": 0,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "alooTikki": {
    "id": "alooTikki",
    "name": "Aloo Tikki",
    "photoKey": "",
    "cuisine": "Street style",
    "diet": "veg",
    "prepMin": 15,
    "cookMin": 15,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 280,
      "protein": 5,
      "carbs": 38,
      "fat": 12
    },
    "ingredients": [
      {
        "name": "Boiled potatoes",
        "qty": 4,
        "unit": ""
      },
      {
        "name": "Poha",
        "qty": 3,
        "unit": "tbsp"
      },
      {
        "name": "Green chilli",
        "qty": 2,
        "unit": "",
        "note": "finely chopped"
      },
      {
        "name": "Ginger",
        "qty": 1,
        "unit": "inch",
        "note": "grated"
      },
      {
        "name": "Coriander",
        "qty": 2,
        "unit": "tbsp",
        "note": "chopped"
      },
      {
        "name": "Chaat masala",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Roasted cumin powder",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Cornflour",
        "qty": 1,
        "unit": "tbsp"
      },
      {
        "name": "Oil",
        "qty": 4,
        "unit": "tbsp"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Tawa"
    ],
    "tips": [
      "Cook on medium heat so they crisp without burning.",
      "Chill the shaped tikkis for 15 minutes if you have time; they hold together better."
    ],
    "why": "Crispy, quick, and uses every potato.",
    "steps": [
      {
        "text": "Peel the boiled potatoes and grate or mash them until there are no lumps. They should feel dry; wet potatoes make tikkis that break.",
        "timerSec": 0,
        "uses": [
          "Boiled potatoes · 4"
        ]
      },
      {
        "text": "Rinse the poha and leave it for two minutes to soften. Mash it into the potatoes with the green chilli, ginger, coriander, chaat masala, cumin powder, cornflour and salt.",
        "timerSec": 120,
        "uses": [
          "Poha · 3 tbsp",
          "Green chilli · 2",
          "Ginger · 1 inch",
          "Cornflour · 1 tbsp"
        ]
      },
      {
        "text": "Divide the mixture into 8 equal balls and flatten each into a patty about 1.5 cm thick. Smooth any cracks around the edges.",
        "timerSec": 0,
        "uses": []
      },
      {
        "text": "Heat the oil on a tawa over medium heat. Place the tikkis on it and cook without moving them until the underside is deep golden and crisp.",
        "timerSec": 300,
        "uses": [
          "Oil · 4 tbsp"
        ]
      },
      {
        "text": "Flip gently and cook the other side until equally golden. Serve hot with green chutney or tamarind chutney.",
        "timerSec": 300,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "alooChaat": {
    "id": "alooChaat",
    "name": "Aloo Chaat",
    "photoKey": "",
    "cuisine": "Street style",
    "diet": "veg",
    "prepMin": 10,
    "cookMin": 10,
    "difficulty": "Easy",
    "servings": 4,
    "nutrition": {
      "kcal": 220,
      "protein": 4,
      "carbs": 36,
      "fat": 7
    },
    "ingredients": [
      {
        "name": "Boiled potatoes",
        "qty": 4,
        "unit": "",
        "note": "chilled if possible"
      },
      {
        "name": "Oil",
        "qty": 2,
        "unit": "tbsp"
      },
      {
        "name": "Lemon",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Chaat masala",
        "qty": 1.5,
        "unit": "tsp"
      },
      {
        "name": "Roasted cumin powder",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Red chilli powder",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Green chilli",
        "qty": 1,
        "unit": "",
        "note": "finely chopped"
      },
      {
        "name": "Tamarind chutney",
        "qty": 2,
        "unit": "tbsp"
      },
      {
        "name": "Coriander",
        "qty": 2,
        "unit": "tbsp",
        "note": "chopped"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Wide pan"
    ],
    "tips": [
      "Crisp the potatoes first for the best chaat.",
      "Potatoes boiled a day ahead and chilled hold their shape better in the pan."
    ],
    "why": "A tangy snack in 15 minutes.",
    "steps": [
      {
        "text": "Peel the boiled potatoes and cut them into 2 cm cubes. Pat them dry so they crisp instead of steaming.",
        "timerSec": 0,
        "uses": [
          "Boiled potatoes · 4"
        ]
      },
      {
        "text": "Heat the oil in a wide pan on medium-high heat. Add the potatoes in one layer and fry, turning now and then, until golden and crisp at the edges.",
        "timerSec": 480,
        "uses": [
          "Oil · 2 tbsp"
        ]
      },
      {
        "text": "Move the hot potatoes to a bowl. Sprinkle over the chaat masala, roasted cumin powder, chilli powder and salt, and toss well.",
        "timerSec": 0,
        "uses": [
          "Chaat masala · 1½ tsp",
          "Roasted cumin powder · ½ tsp",
          "Red chilli powder · ½ tsp"
        ]
      },
      {
        "text": "Add the green chilli, the juice of the lemon and the tamarind chutney and toss again. Taste and adjust the salt and lemon.",
        "timerSec": 0,
        "uses": [
          "Green chilli · 1",
          "Lemon · 1",
          "Tamarind chutney · 2 tbsp"
        ]
      },
      {
        "text": "Scatter the coriander on top and serve straight away, while the potatoes are still crisp.",
        "timerSec": 0,
        "uses": [
          "Coriander · 2 tbsp"
        ]
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "dosa": {
    "id": "dosa",
    "name": "Masala Dosa",
    "photoKey": "",
    "cuisine": "South Indian",
    "diet": "veg",
    "prepMin": 20,
    "cookMin": 35,
    "difficulty": "Medium",
    "servings": 4,
    "nutrition": {
      "kcal": 390,
      "protein": 9,
      "carbs": 60,
      "fat": 12
    },
    "ingredients": [
      {
        "name": "Dosa batter",
        "qty": 3,
        "unit": "cups"
      },
      {
        "name": "Potatoes",
        "qty": 4,
        "unit": ""
      },
      {
        "name": "Onion",
        "qty": 2,
        "unit": "",
        "note": "thinly sliced"
      },
      {
        "name": "Green chilli",
        "qty": 2,
        "unit": "",
        "note": "slit"
      },
      {
        "name": "Ginger",
        "qty": 1,
        "unit": "inch",
        "note": "finely chopped"
      },
      {
        "name": "Mustard seeds",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Chana dal",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Urad dal",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Curry leaves",
        "qty": 1,
        "unit": "sprig"
      },
      {
        "name": "Turmeric",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Oil",
        "qty": 4,
        "unit": "tbsp"
      },
      {
        "name": "Coriander",
        "qty": 2,
        "unit": "tbsp",
        "note": "chopped"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Tawa",
      "Kadai"
    ],
    "tips": [
      "Spread the batter thin on a hot tawa, then lower the heat.",
      "If the batter sticks or clumps, the tawa is too hot: sprinkle water on it and wipe before the next dosa."
    ],
    "why": "A Sunday-morning classic.",
    "steps": [
      {
        "text": "Boil the potatoes until a knife slides in easily. Peel them and mash roughly, leaving some chunks.",
        "timerSec": 900,
        "uses": [
          "Potatoes · 4"
        ]
      },
      {
        "text": "Heat 2 tbsp of the oil in a kadai. Splutter the mustard seeds, then fry the chana dal and urad dal until golden. Add the curry leaves, green chilli and ginger.",
        "timerSec": 90,
        "uses": [
          "Mustard seeds · 1 tsp",
          "Chana dal · 1 tsp",
          "Urad dal · 1 tsp"
        ]
      },
      {
        "text": "Add the onion and cook until soft and translucent. Stir in the turmeric and salt, then the potatoes and a splash of water. Cook for two minutes, add the coriander and take off the heat.",
        "timerSec": 300,
        "uses": [
          "Onion · 2",
          "Turmeric · ½ tsp",
          "Coriander · 2 tbsp"
        ]
      },
      {
        "text": "Heat a tawa until a sprinkle of water sizzles away at once. Wipe it with a lightly oiled cloth, lower the heat and pour a ladle of batter in the centre.",
        "timerSec": 0,
        "uses": [
          "Dosa batter · 3 cups"
        ]
      },
      {
        "text": "Spread the batter outward in quick circles into a thin round. Raise the heat, drizzle a little oil around the edge and cook until the underside is golden and crisp.",
        "timerSec": 150,
        "uses": [
          "Oil · 2 tbsp"
        ]
      },
      {
        "text": "Put a few spoonfuls of the potato masala along the centre, fold the dosa over and serve at once with coconut chutney and sambar. Repeat with the rest of the batter.",
        "timerSec": 0,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "thali": {
    "id": "thali",
    "name": "Kerala Fish Thali",
    "photoKey": "",
    "cuisine": "Kerala",
    "diet": "nonveg",
    "prepMin": 25,
    "cookMin": 45,
    "difficulty": "Medium",
    "servings": 4,
    "nutrition": {
      "kcal": 640,
      "protein": 40,
      "carbs": 62,
      "fat": 24
    },
    "ingredients": [
      {
        "name": "Fish",
        "qty": 600,
        "unit": "g",
        "note": "seer or pomfret, in slices"
      },
      {
        "name": "Rice",
        "qty": 2,
        "unit": "cups"
      },
      {
        "name": "Coconut",
        "qty": 1,
        "unit": "cup",
        "note": "grated"
      },
      {
        "name": "Turmeric",
        "qty": 1,
        "unit": "tsp"
      },
      {
        "name": "Red chilli powder",
        "qty": 2,
        "unit": "tsp"
      },
      {
        "name": "Black pepper",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Ginger-garlic paste",
        "qty": 1,
        "unit": "tbsp"
      },
      {
        "name": "Lemon",
        "qty": 1,
        "unit": ""
      },
      {
        "name": "Tamarind",
        "qty": 1,
        "unit": "tbsp",
        "note": "pulp"
      },
      {
        "name": "Onion",
        "qty": 1,
        "unit": "",
        "note": "thinly sliced"
      },
      {
        "name": "Green chilli",
        "qty": 2,
        "unit": "",
        "note": "slit"
      },
      {
        "name": "Curry leaves",
        "qty": 2,
        "unit": "sprigs"
      },
      {
        "name": "Mustard seeds",
        "qty": 0.5,
        "unit": "tsp"
      },
      {
        "name": "Coconut oil",
        "qty": 4,
        "unit": "tbsp"
      },
      {
        "name": "Salt",
        "qty": null,
        "unit": ""
      }
    ],
    "equipment": [
      "Kadai",
      "Frying pan",
      "Pressure cooker"
    ],
    "tips": [
      "Marinate the fish for 15 minutes.",
      "Swirl the pan instead of stirring the curry, so the fish stays in whole pieces."
    ],
    "why": "A full coastal spread.",
    "steps": [
      {
        "text": "Wash the rice and cook it with 4 cups of water in a pressure cooker for 3 whistles, or boil it in plenty of water until tender and drain. Keep it warm.",
        "timerSec": 1200,
        "uses": [
          "Rice · 2 cups"
        ]
      },
      {
        "text": "Mix half the turmeric, 1½ tsp of the chilli powder, the pepper, ginger-garlic paste, lemon juice and salt into a paste. Rub it over half of the fish slices and leave them to marinate.",
        "timerSec": 900,
        "uses": [
          "Fish · 300 g",
          "Lemon · 1",
          "Ginger-garlic paste · 1 tbsp"
        ]
      },
      {
        "text": "Grind the coconut with the remaining turmeric and chilli powder and half a cup of water to a smooth paste.",
        "timerSec": 0,
        "uses": [
          "Coconut · 1 cup"
        ]
      },
      {
        "text": "For the curry, heat 1 tbsp of the coconut oil in a kadai. Splutter the mustard seeds, then add the onion, green chilli and half the curry leaves and cook until soft.",
        "timerSec": 240,
        "uses": [
          "Mustard seeds · ½ tsp",
          "Onion · 1",
          "Green chilli · 2"
        ]
      },
      {
        "text": "Add the coconut paste, tamarind pulp, salt and one cup of water. Bring to a gentle simmer, slide in the remaining fish and cook without stirring hard until the fish is opaque and flakes easily.",
        "timerSec": 600,
        "uses": [
          "Fish · 300 g",
          "Tamarind · 1 tbsp"
        ]
      },
      {
        "text": "Heat the remaining coconut oil in a frying pan on medium heat. Fry the marinated fish with the rest of the curry leaves for three to four minutes a side, until crisp outside and cooked through.",
        "timerSec": 480,
        "uses": [
          "Coconut oil · 3 tbsp",
          "Curry leaves · 1 sprig"
        ]
      },
      {
        "text": "Serve the rice with the fish curry poured over, and the fried fish on the side.",
        "timerSec": 0,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  },
  "biryani": {
    "id": "biryani",
    "name": "Sunday Biryani",
    "photoKey": "",
    "cuisine": "Hyderabadi",
    "diet": "nonveg",
    "prepMin": 30,
    "cookMin": 50,
    "difficulty": "Advanced",
    "servings": 4,
    "nutrition": {
      "kcal": 620,
      "protein": 32,
      "carbs": 70,
      "fat": 22
    },
    "ingredients": [
      {
        "name": "Chicken",
        "qty": 1,
        "unit": "kg"
      },
      {
        "name": "Basmati rice",
        "qty": 3,
        "unit": "cups"
      },
      {
        "name": "Curd",
        "qty": 1,
        "unit": "cup"
      },
      {
        "name": "Fried onions",
        "qty": 1,
        "unit": "cup"
      }
    ],
    "equipment": [
      "Heavy pot"
    ],
    "tips": [
      "Seal the lid with dough for a proper dum."
    ],
    "why": "Shazia's celebration recipe.",
    "steps": [
      {
        "text": "Marinate the chicken in curd and spices.",
        "timerSec": 0,
        "uses": [
          "Chicken · 1 kg"
        ]
      },
      {
        "text": "Par-boil the rice.",
        "timerSec": 480,
        "uses": [
          "Rice · 3 cups"
        ]
      },
      {
        "text": "Layer and cook on dum.",
        "timerSec": 1500,
        "uses": []
      }
    ],
    "source": "catalog",
    "complete": true
  }
};

/**
 * Each recipe shows its own licensed photograph (found by scripts/fetch-photos.ts, written by
 * npm run library:build), or a plain placeholder. Never a picture of a different dish.
 */
export const CATALOG_RECIPES: Record<string, Recipe> = Object.fromEntries(
  Object.entries(BUILT_IN).map(([id, r]) => [id, { ...r, image: (CATALOG_IMAGES as Record<string, RecipeImage>)[id] ?? null }]),
);
