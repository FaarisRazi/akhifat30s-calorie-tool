// Shared by calc.js, photo.js and barcode.js so all three food-lookup paths
// (voice/text, camera photo, barcode) use the exact same data sources.

const FALLBACKS = {
  'chicken breast': { calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  'white rice': { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  'brown rice': { calories: 123, protein: 2.6, carbs: 26, fat: 1 },
  'egg': { calories: 155, protein: 13, carbs: 1.1, fat: 11 },
  'whole milk': { calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3 },
  'skimmed milk': { calories: 34, protein: 3.4, carbs: 5, fat: 0.1 },
  'olive oil': { calories: 884, protein: 0, carbs: 0, fat: 100 },
  'butter': { calories: 717, protein: 0.9, carbs: 0.1, fat: 81 },
  'white bread': { calories: 265, protein: 9, carbs: 49, fat: 3.2 },
  'oats': { calories: 389, protein: 16.9, carbs: 66, fat: 6.9 },
  'apple': { calories: 52, protein: 0.3, carbs: 14, fat: 0.2 },
  'banana': { calories: 89, protein: 1.1, carbs: 23, fat: 0.3 },
  'orange': { calories: 47, protein: 0.9, carbs: 12, fat: 0.1 },
  'cucumber': { calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1 },
  'tomato': { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
  'potato': { calories: 77, protein: 2, carbs: 17, fat: 0.1 },
  'sweet potato': { calories: 86, protein: 1.6, carbs: 20, fat: 0.1 },
  'lentils': { calories: 116, protein: 9, carbs: 20, fat: 0.4 },
  'chickpeas': { calories: 164, protein: 8.9, carbs: 27, fat: 2.6 },
  'greek yogurt': { calories: 59, protein: 10, carbs: 3.6, fat: 0.4 },
  'cheddar': { calories: 403, protein: 25, carbs: 1.3, fat: 33 },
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
};

const LIQUID_KEYWORDS = ['milk', 'water', 'juice', 'oil', 'sauce', 'soup', 'broth', 'drink', 'tea', 'coffee', 'cola', 'beverage', 'yogurt', 'kefir', 'cream'];

function isLiquid(name) {
  const lower = name.toLowerCase();
  // Word-boundary match, not substring: "steak" contains "tea" as a
  // substring and would otherwise be misread as a liquid.
  return LIQUID_KEYWORDS.some(k => new RegExp(`\\b${k}\\b`).test(lower));
}

function findFallback(name) {
  const lower = name.toLowerCase();
  if (FALLBACKS[lower]) return { key: lower, data: FALLBACKS[lower] };
  for (const key of Object.keys(FALLBACKS)) {
    if (lower.includes(key) || key.includes(lower)) return { key, data: FALLBACKS[key] };
  }
  return null;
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
// barcode lookup) into full macro values, trying OFF then the static
// fallback table, same precedence calc.js always used.
async function resolveItem({ name, brand, amount, unit }) {
  const query = brand ? `${brand} ${name}` : name;
  const safeAmount = Number(amount) > 0 ? Number(amount) : 100;
  const safeUnit = unit === 'ml' ? 'ml' : (isLiquid(name) ? 'ml' : 'g');

  let per100 = await lookupOpenFoodFacts(query).catch(() => null);
  let source = 'openfoodfacts';
  let fallbackName = null;

  if (!per100) {
    const fb = findFallback(name);
    if (fb) {
      per100 = fb.data;
      source = 'fallback';
      fallbackName = `${fb.key} (generic)`;
    } else {
      per100 = { calories: 0, protein: 0, carbs: 0, fat: 0 };
      source = 'fallback';
      fallbackName = `${name} (unknown)`;
    }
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
  resolveItem,
  totalsOf,
};
