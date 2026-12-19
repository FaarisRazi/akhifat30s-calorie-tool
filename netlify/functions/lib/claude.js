// Thin wrapper around the Anthropic Messages API, used by calc.js (voice/text)
// and photo.js (camera). No SDK dependency -- plain fetch, forcing a single
// tool call so the response is always structured JSON, never prose to parse.
//
// If BEDROCK_ACCESS_KEY_ID/BEDROCK_SECRET_ACCESS_KEY are set, calls route
// through Bedrock instead (billed to AWS credits, not the Anthropic account)
// -- see bedrock.js. Until those env vars exist, behavior is identical to
// before. (Deliberately not AWS_*: those names are reserved by the Lambda
// runtime Netlify Functions run on and are always present regardless of
// configuration -- see bedrock.js for what that caused.)

const { invokeBedrockClaude, whoAmI } = require('./bedrock');

const MODEL = 'claude-haiku-4-5-20251001';

const LOG_ITEMS_TOOL = {
  name: 'log_food_items',
  description: 'The distinct food items extracted from what the user said, typed, or photographed.',
  input_schema: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'Generic or branded food name, corrected for any speech-to-text or spelling mistakes.',
            },
            brand: {
              type: ['string', 'null'],
              description: 'Brand or restaurant name if one was mentioned or visible (e.g. "Almarai", "McDonald\'s"), else null.',
            },
            amount: {
              type: 'number',
              description: 'Quantity in grams (solids) or millilitres (liquids). Default to a reasonable serving (100) if not stated.',
            },
            unit: { type: 'string', enum: ['g', 'ml'] },
          },
          required: ['name', 'amount', 'unit'],
        },
      },
    },
    required: ['items'],
  },
};

async function extractFoodItems({ apiKey, system, content }) {
  if (process.env.BEDROCK_ACCESS_KEY_ID && process.env.BEDROCK_SECRET_ACCESS_KEY) {
    // Bedrock is a cost optimization, not a dependency -- any failure here
    // (bad credentials, wrong region, Bedrock downtime) must fall through to
    // the direct Anthropic call below, never take down the whole feature.
    try {
      const data = await invokeBedrockClaude({
        system,
        content,
        tools: [LOG_ITEMS_TOOL],
        toolChoice: { type: 'tool', name: 'log_food_items' },
        maxTokens: 2048,
      });
      const toolUse = (data.content || []).find((b) => b.type === 'tool_use');
      if (!toolUse || !Array.isArray(toolUse.input?.items)) {
        throw new Error('Claude (via Bedrock) did not return structured food items');
      }
      return toolUse.input.items;
    } catch (err) {
      console.error('Bedrock call failed, falling back to direct Anthropic API:', err);
      try {
        console.error('Bedrock credentials belong to:', await whoAmI());
      } catch (whoAmIErr) {
        console.error('Could not identify Bedrock credentials either:', whoAmIErr);
      }
    }
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2048,
      system,
      messages: [{ role: 'user', content }],
      tools: [LOG_ITEMS_TOOL],
      tool_choice: { type: 'tool', name: 'log_food_items' },
    }),
  });

  if (!res.ok) {
    throw new Error(`Claude API error ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  const toolUse = (data.content || []).find((b) => b.type === 'tool_use');
  if (!toolUse || !Array.isArray(toolUse.input?.items)) {
    throw new Error('Claude did not return structured food items');
  }
  return toolUse.input.items;
}

module.exports = { extractFoodItems };
