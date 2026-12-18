const { extractFoodItems } = require('./lib/claude');
const { resolveItem, totalsOf } = require('./lib/nutrition');
const { checkAndIncrementUsage, DAILY_LIMIT } = require('./lib/rateLimit');

const SYSTEM_PROMPT = `You are a food-logging parser for a calorie tracking app. The user photographed their meal, a nutrition label, or a packaged product.

Identify each distinct food item visible:
- Name it generically (e.g. "chicken biryani") or by brand if the packaging/label shows one.
- Estimate a realistic serving amount in grams (or ml for liquids) from what's visible. This is a visual estimate, not a scale reading -- make your best reasonable guess rather than defaulting everything to 100.
- Infer unit: "ml" for liquids, "g" for everything else.`;

// Netlify Functions cap the whole request body at 6MB; base64 inflates the
// original by ~1.33x, so reject early with a clear message instead of a
// generic 502 from a payload the platform already truncated.
const MAX_BASE64_CHARS = 4_000_000;

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: 'Invalid JSON body' };
  }

  const { image, mediaType } = body;
  if (!image || !mediaType) {
    return { statusCode: 400, headers, body: 'Missing image or mediaType' };
  }
  if (image.length > MAX_BASE64_CHARS) {
    return { statusCode: 413, headers, body: 'Photo is too large — try a smaller image.' };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, headers, body: 'ANTHROPIC_API_KEY is not configured' };
  }

  const usage = await checkAndIncrementUsage(event.headers.authorization);
  if (!usage.ok) {
    return { statusCode: 429, headers, body: `You've hit today's ${DAILY_LIMIT}-log limit — try again tomorrow.` };
  }

  try {
    const parsed = await extractFoodItems({
      apiKey,
      system: SYSTEM_PROMPT,
      content: [
        { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
        { type: 'text', text: 'What food items and roughly how much of each is in this photo?' },
      ],
    });

    const items = await Promise.all(parsed.map((p) => resolveItem(p).then((item) => ({ ...item, estimated: true }))));
    const totals = totalsOf(items);

    return {
      statusCode: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, totals }),
    };
  } catch (err) {
    console.error('photo failed:', err);
    return { statusCode: 502, headers, body: "Couldn't read that photo — try again." };
  }
};
