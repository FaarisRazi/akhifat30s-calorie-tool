const { extractFoodItems } = require('./lib/claude');
const { resolveItem, totalsOf } = require('./lib/nutrition');
const { checkAndIncrementUsage, DAILY_LIMIT } = require('./lib/rateLimit');

const SYSTEM_PROMPT = `You are a food-logging parser for a calorie tracking app. The user dictated or typed a list of foods they ate -- possibly with speech-to-text errors, brand names, and up to around 30 items in one go, separated by commas, periods, or just run together.

Extract each distinct food item:
- Fix obvious transcription mistakes (e.g. "buy roni" -> "biryani", "almani milk" -> "Almarai milk").
- If a brand or restaurant is named (e.g. McDonald's, Almarai), set it as the brand field and keep the product name separate.
- Infer unit: "ml" for liquids (milk, juice, water, oil, soda, soup, etc.), "g" for everything else.
- If no amount is given for an item, default amount to 100.`;

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  const text = (event.queryStringParameters || {}).text || '';
  if (!text.trim()) {
    return { statusCode: 200, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [], totals: totalsOf([]) }) };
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
      content: [{ type: 'text', text }],
    });

    const items = await Promise.all(parsed.map((p) => resolveItem(p)));
    const totals = totalsOf(items);

    return {
      statusCode: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, totals }),
    };
  } catch (err) {
    console.error('calc failed:', err);
    return { statusCode: 502, headers, body: "Couldn't parse that — try again." };
  }
};
