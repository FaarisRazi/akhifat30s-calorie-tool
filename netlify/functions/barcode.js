const { lookupOpenFoodFactsBarcode, totalsOf } = require('./lib/nutrition');

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  const params = event.queryStringParameters || {};
  const code = (params.code || '').trim();
  const amount = Number(params.amount) > 0 ? Number(params.amount) : 100;
  if (!code) {
    return { statusCode: 400, headers, body: 'Missing barcode code' };
  }

  try {
    const product = await lookupOpenFoodFactsBarcode(code);
    if (!product) {
      return { statusCode: 404, headers, body: "That barcode isn't in Open Food Facts — try the camera or type it in." };
    }

    const factor = amount / 100;
    const unit = /milk|juice|water|drink|soda|oil/i.test(product.name) ? 'ml' : 'g';
    // OFF's "brands" field is often comma-separated and already repeats the
    // product name (e.g. brands "Ferrero, Nutella", name "Nutella") -- only
    // prefix it when it actually adds information.
    const hasBrand = product.brand && !product.brand.toLowerCase().includes(product.name.toLowerCase());
    const item = {
      name: hasBrand ? `${product.brand} ${product.name}` : product.name,
      amount,
      unit,
      calories: product.per100.calories * factor,
      protein: product.per100.protein * factor,
      carbs: product.per100.carbs * factor,
      fat: product.per100.fat * factor,
      source: 'openfoodfacts',
      fallback_name: null,
    };

    return {
      statusCode: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [item], totals: totalsOf([item]) }),
    };
  } catch (err) {
    console.error('barcode lookup failed:', err);
    return { statusCode: 502, headers, body: "Couldn't look up that barcode — try again." };
  }
};
