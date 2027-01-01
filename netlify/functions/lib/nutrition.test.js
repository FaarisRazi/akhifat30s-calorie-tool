// Run: node netlify/functions/lib/nutrition.test.js
const assert = require('assert');
const { findFallback, resolveItem } = require('./nutrition');

const keyOf = (name) => (findFallback(name) || { key: null }).key;
const expected = {
  // Used to match a shorter entry inside the name.
  'watermelon': 'watermelon', 'coconut water': 'coconut water', 'eggplant': 'eggplant', 'pineapple': 'pineapple',
  'grilled chicken thigh': 'chicken thigh', 'chicken biryani': 'biryani', 'Mutton Biryani': 'biryani',
  'almond': 'almonds', 'almond butter': 'almond butter', 'brown rice': 'brown rice', 'sweet potatoes': 'sweet potato',
  // No entry fits, so USDA/Open Food Facts should answer.
  'peanut butter toast': null, 'chocolate milk': 'chocolate milk', 'strawberry milk': null, 'fried chicken': null, 'rice pudding': null, 'steak': null, 'cooked oats': null,
  // Raw weight never gets a cooked value.
  'dry rice': 'raw rice', 'uncooked pasta': 'raw pasta', 'raw chicken breast': 'raw chicken breast', 'raw beef': null, 'dry lentils': null,
  'raw almonds': 'almonds', 'dry oats': 'oats',
  // Ordinary phrasings still match.
  'Eggs': 'egg', 'boiled eggs': 'egg', 'cooked basmati rice': 'rice', 'rice, white': 'white rice', 'grilled chicken': 'chicken',
  'extra virgin olive oil': 'olive oil', 'medjool dates': 'dates', 'tomatoes': 'tomato', '': null,
};
for (const [name, key] of Object.entries(expected)) assert.strictEqual(keyOf(name), key, name);

// Worked examples published in blog/ and faq/. If one changes, update the page.
const published = [
  ['eggs', 150, 233], ['oats', 50, 195], ['milk', 200, 122], ['banana', 120, 107], ['dates', 24, 68], ['biryani', 350, 578],
  ['chicken biryani', 350, 578], ['yogurt', 100, 61], ['orange juice', 250, 113], ['rice', 200, 260], ['chicken breast', 150, 248],
  ['olive oil', 10, 88], ['bread', 60, 159], ['greek yogurt', 200, 118], ['almonds', 20, 116], ['salmon', 180, 374],
  ['potato', 300, 231], ['apple', 150, 78], ['dry rice', 300, 1095], ['raw chicken breast', 500, 600],
];
(async () => {
  for (const [name, amount, kcal] of published) {
    const item = await resolveItem({ name, amount, unit: 'g' });
    // Half-calories (577.5, 112.5) land either side in floating point.
    assert.ok(Math.abs(item.calories - kcal) <= 0.51, `${name}: ${item.calories} vs ${kcal}`);
  }
  console.log('nutrition: ok');
})();
