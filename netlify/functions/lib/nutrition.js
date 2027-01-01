// Shared by calc.js, photo.js and barcode.js so all three food-lookup paths
// (voice/text, camera photo, barcode) use the exact same data sources.

const FALLBACKS = {
  'chicken breast': { calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  'chicken': { calories: 165, protein: 31, carbs: 0, fat: 3.6 }, // bare "chicken" assumed to mean breast, same as MyFitnessPal/Yazio-style defaults
  'chicken thigh': { calories: 209, protein: 26, carbs: 0, fat: 10.9 },
  'turkey breast': { calories: 135, protein: 30, carbs: 0, fat: 1 },
  'ground beef': { calories: 254, protein: 17, carbs: 0, fat: 20 },
  'beef': { calories: 250, protein: 26, carbs: 0, fat: 15 },
  'shrimp': { calories: 99, protein: 24, carbs: 0.2, fat: 0.3 },
  'white rice': { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  'rice': { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  'brown rice': { calories: 123, protein: 2.6, carbs: 26, fat: 1 },
  'quinoa': { calories: 120, protein: 4.4, carbs: 21.3, fat: 1.9 },
  'egg': { calories: 155, protein: 13, carbs: 1.1, fat: 11 },
  'milk': { calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3 }, // dairy default; "almond/oat/soy milk" below override by more specific match
  'whole milk': { calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3 },
  'skimmed milk': { calories: 34, protein: 3.4, carbs: 5, fat: 0.1 },
  'almond milk': { calories: 17, protein: 0.6, carbs: 1.5, fat: 1.1 },
  'oat milk': { calories: 47, protein: 1, carbs: 7.5, fat: 1.5 },
  'soy milk': { calories: 33, protein: 2.9, carbs: 1.8, fat: 1.6 },
  'coconut milk': { calories: 230, protein: 2.3, carbs: 5.5, fat: 24 }, // canned, full-fat
  'water': { calories: 0, protein: 0, carbs: 0, fat: 0 },
  'orange juice': { calories: 45, protein: 0.7, carbs: 10.4, fat: 0.2 },
  'apple juice': { calories: 46, protein: 0.1, carbs: 11.3, fat: 0.1 },
  'olive oil': { calories: 884, protein: 0, carbs: 0, fat: 100 },
  'butter': { calories: 717, protein: 0.9, carbs: 0.1, fat: 81 },
  'peanut butter': { calories: 588, protein: 25, carbs: 20, fat: 50 },
  'white bread': { calories: 265, protein: 9, carbs: 49, fat: 3.2 },
  'bread': { calories: 265, protein: 9, carbs: 49, fat: 3.2 },
  'oats': { calories: 389, protein: 16.9, carbs: 66, fat: 6.9 },
  'apple': { calories: 52, protein: 0.3, carbs: 14, fat: 0.2 },
  'banana': { calories: 89, protein: 1.1, carbs: 23, fat: 0.3 },
  'orange': { calories: 47, protein: 0.9, carbs: 12, fat: 0.1 },
  'avocado': { calories: 160, protein: 2, carbs: 8.5, fat: 14.7 },
  'cucumber': { calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1 },
  'tomato': { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
  'potato': { calories: 77, protein: 2, carbs: 17, fat: 0.1 },
  'sweet potato': { calories: 86, protein: 1.6, carbs: 20, fat: 0.1 },
  'lentils': { calories: 116, protein: 9, carbs: 20, fat: 0.4 },
  'chickpeas': { calories: 164, protein: 8.9, carbs: 27, fat: 2.6 },
  'black beans': { calories: 132, protein: 8.9, carbs: 24, fat: 0.5 },
  'hummus': { calories: 166, protein: 7.9, carbs: 14.3, fat: 9.6 },
  'yogurt': { calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3 }, // plain whole-milk yogurt
  'greek yogurt': { calories: 59, protein: 10, carbs: 3.6, fat: 0.4 },
  'cheddar': { calories: 403, protein: 25, carbs: 1.3, fat: 33 },
  'cheese': { calories: 403, protein: 25, carbs: 1.3, fat: 33 },
  'almonds': { calories: 579, protein: 21, carbs: 22, fat: 50 },
  'tuna': { calories: 132, protein: 28, carbs: 0, fat: 1.3 },
  'salmon': { calories: 208, protein: 20, carbs: 0, fat: 13 },
  'dates': { calories: 282, protein: 2.5, carbs: 75, fat: 0.4 },
  'honey': { calories: 304, protein: 0.3, carbs: 82, fat: 0 },
  'sugar': { calories: 387, protein: 0, carbs: 100, fat: 0 },
  'flour': { calories: 364, protein: 10, carbs: 76, fat: 1 },
  'pasta': { calories: 131, protein: 5, carbs: 25, fat: 1.1 },
  'broccoli': { calories: 34, protein: 2.8, carbs: 7, fat: 0.4 },
  'spinach': { calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  // Homemade dishes never show up as a single Open Food Facts product (OFF
  // is packaged/branded foods), so they always fell through to "(unknown)".
  // Generic chicken biryani average, varies by recipe/meat.
  'biryani': { calories: 165, protein: 8, carbs: 20, fat: 6 },
  // Foods whose names contain another entry ("watermelon"/"water"), plus the
  // raw versions of staples listed cooked above. Kept here because USDA's
  // search answers "dry rice" with rice noodles.
  'watermelon': { calories: 30, protein: 0.6, carbs: 7.6, fat: 0.2 },
  'pineapple': { calories: 50, protein: 0.5, carbs: 13.1, fat: 0.1 },
  'eggplant': { calories: 25, protein: 1, carbs: 5.9, fat: 0.2 },
  'coconut water': { calories: 19, protein: 0.7, carbs: 3.7, fat: 0.2 },
  'chocolate milk': { calories: 83, protein: 3.2, carbs: 10.3, fat: 3.4 }, // USDA search answers with milk chocolate bars
  'egg white': { calories: 52, protein: 10.9, carbs: 0.7, fat: 0.2 },
  'fried egg': { calories: 196, protein: 13.6, carbs: 0.8, fat: 14.8 },
  'almond butter': { calories: 614, protein: 21, carbs: 18.8, fat: 55.5 },
  'cheddar cheese': { calories: 403, protein: 25, carbs: 1.3, fat: 33 },
  'raw rice': { calories: 365, protein: 7.1, carbs: 80, fat: 0.7 },
  'raw white rice': { calories: 365, protein: 7.1, carbs: 80, fat: 0.7 },
  'raw pasta': { calories: 371, protein: 13, carbs: 74.7, fat: 1.5 },
  'raw chicken breast': { calories: 120, protein: 22.5, carbs: 0, fat: 2.6 },
};

// Entries above that hold cooked values, so "raw"/"dry" must not match them.
const COOKED_ENTRIES = new Set(['chicken breast', 'chicken', 'chicken thigh', 'turkey breast', 'beef', 'shrimp', 'white rice', 'rice', 'brown rice', 'quinoa', 'lentils', 'chickpeas', 'black beans', 'pasta', 'tuna']);

// Words that don't change which entry a food is. "fried" is deliberately
// absent: it adds fat, so it needs its own value.
const COOKING_WORDS = new Set(['cooked', 'boiled', 'hard', 'soft', 'steamed', 'grilled', 'baked', 'roasted']);
const NEUTRAL_WORDS = new Set([...COOKING_WORDS, 'fresh', 'plain', 'organic', 'ripe', 'large', 'medium', 'small', 'boneless', 'skinless', 'fillet', 'sliced', 'chopped', 'basmati', 'jasmine', 'medjool', 'extra', 'virgin']);

// Lowercased, singular, with "dry"/"uncooked" folded into "raw".
function foodWords(name) {
  return name.toLowerCase().split(/[^a-z]+/).filter(Boolean)
    .map((w) => (w === 'dry' || w === 'uncooked' ? 'raw' : w.replace(/oes$/, 'o').replace(/s$/, '')));
}

const wordKey = (words) => [...words].sort().join(' ');
const FALLBACK_INDEX = new Map(Object.keys(FALLBACKS).map((key) => [wordKey(foodWords(key)), key]));

const LIQUID_KEYWORDS = ['milk', 'water', 'juice', 'oil', 'sauce', 'soup', 'broth', 'drink', 'tea', 'coffee', 'cola', 'beverage', 'yogurt', 'kefir', 'cream'];

function isLiquid(name) {
  const lower = name.toLowerCase();
  // Word-boundary match, not substring: "steak" contains "tea" as a
  // substring and would otherwise be misread as a liquid.
  return LIQUID_KEYWORDS.some(k => new RegExp(`\\b${k}\\b`).test(lower));
}

// Every word has to be accounted for. Partial matches are wrong far more often
// than useful ("watermelon" is not "water"); anything else goes on to USDA.
function findFallback(name) {
  const all = foodWords(name);
  const words = all.filter((w) => !NEUTRAL_WORDS.has(w));
  let key = FALLBACK_INDEX.get(wordKey(all)) || FALLBACK_INDEX.get(wordKey(words));

  if (!key && words.includes('raw')) {
    key = FALLBACK_INDEX.get(wordKey(words.filter((w) => w !== 'raw')));
    if (COOKED_ENTRIES.has(key)) return null;
  }
  // The oats entry is dry weight; cooked oats are mostly water.
  if (key === 'oats' && all.some((w) => COOKING_WORDS.has(w))) return null;
  // The biryani entry is an average across meats.
  if (!key && all[all.length - 1] === 'biryani') key = 'biryani';

  return key ? { key, data: FALLBACKS[key] } : null;
}

async function lookupOpenFoodFacts(name) {
  // ponytail: Open Food Facts retired cgi/search.pl (returns "Page temporarily
  // unavailable"); this is their current replacement, same nutriments field names.
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(name)}&page_size=1&fields=nutriments`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const n = data.hits && data.hits[0] && data.hits[0].nutriments;
  if (!n || n['energy-kcal_100g'] == null) return null;
  return {
    calories: n['energy-kcal_100g'] || 0,
    protein: n['proteins_100g'] || 0,
    carbs: n['carbohydrates_100g'] || 0,
    fat: n['fat_100g'] || 0,
  };
}

// USDA FoodData Central: the US government's reference nutrition database --
// curated and lab-measured, not crowd-submitted like Open Food Facts. Used
// here for generic/raw foods ("milk", "chicken", "rice") where it's far more
// reliable than OFF's free-text search, which ranks by text relevance and
// happily returns an oddball branded product for a one-word query (e.g. a
// 580kcal/100g "Milk Classic Milk" entry for a bare "milk" search). Falls
// back to OFF for anything USDA doesn't have (mixed dishes, regional foods).
// DEMO_KEY works out of the box with a low shared rate limit; set
// USDA_API_KEY (free, instant signup at fdc.nal.usda.gov/api-key-signup) for
// production-grade quota.
async function lookupUsda(name) {
  const apiKey = process.env.USDA_API_KEY || 'DEMO_KEY';
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(name)}&dataType=Foundation,SR%20Legacy&pageSize=1&api_key=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const nutrients = data.foods && data.foods[0] && data.foods[0].foodNutrients;
  if (!nutrients) return null;

  const byNumber = Object.fromEntries(nutrients.map((n) => [n.nutrientNumber, n.value]));
  // 203 protein, 205 carbs, 204 fat are stable across all food records.
  // Energy is not: SR Legacy/Branded records use "208" (Energy, kcal), but
  // newer "Foundation" records replace it with "957"/"958" (Energy, Atwater
  // General/Specific Factors) instead -- same unit (kcal), different code.
  const calories = byNumber['208'] ?? byNumber['958'] ?? byNumber['957'];
  if (calories == null) return null;
  return {
    calories,
    protein: byNumber['203'] || 0,
    carbs: byNumber['205'] || 0,
    fat: byNumber['204'] || 0,
  };
}

async function lookupOpenFoodFactsBarcode(barcode) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,nutriments`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const n = data.product && data.product.nutriments;
  if (data.status !== 1 || !n || n['energy-kcal_100g'] == null) return null;
  return {
    name: data.product.product_name || barcode,
    brand: data.product.brands || null,
    per100: {
      calories: n['energy-kcal_100g'] || 0,
      protein: n['proteins_100g'] || 0,
      carbs: n['carbohydrates_100g'] || 0,
      fat: n['fat_100g'] || 0,
    },
  };
}

// Resolves one parsed item (name/brand/amount/unit from the LLM, or from a
// barcode lookup) into full macro values.
//
// Precedence depends on whether a brand was given:
// - Branded ("Almarai milk", "Nutella"): OFF first -- its branded/packaged
//   product coverage is what it's actually good at -- then fall back to the
//   generic sources below by bare name.
// - Generic ("milk", "chicken", "rice"): curated table -> USDA FoodData
//   Central -> OFF last. OFF's free-text search is unreliable for one-word
//   generic queries (see lookupUsda's comment), so it's the last resort here,
//   not the first attempt.
async function resolveItem({ name, brand, amount, unit }) {
  const safeAmount = Number(amount) > 0 ? Number(amount) : 100;
  const safeUnit = unit === 'ml' ? 'ml' : (isLiquid(name) ? 'ml' : 'g');

  let per100 = null;
  let source = null;
  let fallbackName = null;

  if (brand) {
    per100 = await lookupOpenFoodFacts(`${brand} ${name}`).catch(() => null);
    if (per100) source = 'openfoodfacts';
  }

  if (!per100) {
    const fb = findFallback(name);
    if (fb) {
      per100 = fb.data;
      source = 'fallback';
      fallbackName = `${fb.key} (generic)`;
    }
  }

  if (!per100) {
    per100 = await lookupUsda(name).catch(() => null);
    if (per100) { source = 'usda'; fallbackName = null; }
  }

  if (!per100 && !brand) {
    per100 = await lookupOpenFoodFacts(name).catch(() => null);
    if (per100) source = 'openfoodfacts';
  }

  if (!per100) {
    per100 = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    source = 'fallback';
    fallbackName = `${name} (unknown)`;
  }

  const factor = safeAmount / 100;
  return {
    name: brand ? `${brand} ${name}` : name,
    amount: safeAmount,
    unit: safeUnit,
    calories: per100.calories * factor,
    protein: per100.protein * factor,
    carbs: per100.carbs * factor,
    fat: per100.fat * factor,
    source,
    fallback_name: fallbackName,
  };
}

function totalsOf(items) {
  return items.reduce((acc, item) => {
    acc.calories += item.calories;
    acc.protein += item.protein;
    acc.carbs += item.carbs;
    acc.fat += item.fat;
    return acc;
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
}

module.exports = {
  FALLBACKS,
  isLiquid,
  findFallback,
  lookupOpenFoodFacts,
  lookupOpenFoodFactsBarcode,
  lookupUsda,
  resolveItem,
  totalsOf,
};
