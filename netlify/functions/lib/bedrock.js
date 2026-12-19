// Calls Claude through Amazon Bedrock Runtime instead of Anthropic directly,
// so usage draws down AWS credits instead of the Anthropic account. Only
// used when BEDROCK_ACCESS_KEY_ID/BEDROCK_SECRET_ACCESS_KEY are set (see
// claude.js) -- Bedrock's Anthropic Messages API mirrors the direct API's
// request/response shape (content blocks, tool_use), just without a
// top-level "model" field (the model is in the URL) and with
// "anthropic_version" instead.
//
// Deliberately NOT named AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY/AWS_REGION:
// those are reserved by the AWS Lambda runtime that Netlify Functions run
// on, and are ALWAYS present (ambient temporary credentials for the
// function's own execution role, unrelated to Bedrock) -- using those names
// made this code think Bedrock was configured when it never was, and the
// real request failed against Netlify's own backend AWS account instead of
// any account we control.

const { signRequest } = require('./aws-sigv4');

const REGION = process.env.BEDROCK_REGION || 'eu-north-1';
// Cross-region inference profile ID (required for this model in this
// account), not the bare foundation-model ID -- confirmed via the Bedrock
// console's "Open in playground" link for Claude Haiku 4.5 in eu-north-1.
const MODEL_ID = process.env.BEDROCK_MODEL_ID || 'eu.anthropic.claude-haiku-4-5-20251001-v1:0';
const HOST = `bedrock-runtime.${REGION}.amazonaws.com`;

async function invokeBedrockClaude({ system, content, tools, toolChoice, maxTokens = 2048 }) {
  const accessKeyId = process.env.BEDROCK_ACCESS_KEY_ID;
  const secretAccessKey = process.env.BEDROCK_SECRET_ACCESS_KEY;

  const body = JSON.stringify({
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content }],
    tools,
    tool_choice: toolChoice,
  });

  const path = `/model/${MODEL_ID}/invoke`;
  const headers = signRequest({
    host: HOST,
    path,
    region: REGION,
    // AWS's own InvokeModel error (not the general SigV4 reference docs,
    // which say "bedrock-runtime") confirmed the SigV4 credential scope must
    // be 'bedrock': "Credential should be scoped to correct service: 'bedrock'."
    service: 'bedrock',
    body,
    accessKeyId,
    secretAccessKey,
  });

  const res = await fetch(`https://${HOST}${path}`, { method: 'POST', headers, body });

  if (!res.ok) {
    throw new Error(`Bedrock InvokeModel error ${res.status}: ${await res.text()}`);
  }

  return res.json();
}

// Diagnostic only, never thrown: identifies which AWS account/user the
// configured credentials actually belong to, so a confusing Bedrock error
// (e.g. "invalid model identifier") can be traced to "wrong account/region"
// vs. "wrong model ID" without guessing. Read-only, zero-cost AWS call.
async function whoAmI() {
  const accessKeyId = process.env.BEDROCK_ACCESS_KEY_ID;
  const secretAccessKey = process.env.BEDROCK_SECRET_ACCESS_KEY;
  const host = `sts.${REGION}.amazonaws.com`;
  const body = 'Action=GetCallerIdentity&Version=2011-06-15';

  const headers = signRequest({
    host,
    path: '/',
    region: REGION,
    service: 'sts',
    body,
    accessKeyId,
    secretAccessKey,
    contentType: 'application/x-www-form-urlencoded',
  });

  const res = await fetch(`https://${host}/`, { method: 'POST', headers, body });
  const text = await res.text();
  if (!res.ok) throw new Error(`STS GetCallerIdentity ${res.status}: ${text}`);
  return text;
}

module.exports = { invokeBedrockClaude, whoAmI };
