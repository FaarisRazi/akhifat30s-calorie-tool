// Run with: node netlify/functions/lib/aws-sigv4.test.js
// Checks the parts of the hand-rolled SigV4 signer most likely to silently
// break: exact percent-encoding of reserved characters, and canonical
// header/payload-hash construction. Does not verify the final signature
// against an external oracle -- that's delegated to Node's own (trusted)
// crypto primitives, which this doesn't need to re-prove.

const assert = require('assert');
const crypto = require('crypto');
const { signRequest, uriEncode, canonicalUri } = require('./aws-sigv4');

// AWS's UriEncode keeps only A-Z a-z 0-9 - . _ ~; everything else encoded,
// uppercase hex, space as %20 (not '+').
assert.strictEqual(uriEncode('abc-DEF.123_~'), 'abc-DEF.123_~');
assert.strictEqual(uriEncode(' '), '%20');
assert.strictEqual(uriEncode(':'), '%3A');
assert.strictEqual(uriEncode("!'()*"), '%21%27%28%29%2A');

// The colon in a Bedrock inference-profile ID must be encoded within its
// path segment, while '/' stays a literal separator.
assert.strictEqual(
  canonicalUri('/model/eu.anthropic.claude-haiku-4-5-20251001-v1:0/invoke'),
  '/model/eu.anthropic.claude-haiku-4-5-20251001-v1%3A0/invoke'
);

const body = JSON.stringify({ ping: 'pong' });
const headers = signRequest({
  host: 'bedrock-runtime.eu-north-1.amazonaws.com',
  path: '/model/eu.anthropic.claude-haiku-4-5-20251001-v1:0/invoke',
  region: 'eu-north-1',
  service: 'bedrock-runtime',
  body,
  accessKeyId: 'AKIDEXAMPLE',
  secretAccessKey: 'secret',
});

// Headers that must be signed, sorted alphabetically.
assert.strictEqual(headers['x-amz-content-sha256'], crypto.createHash('sha256').update(body, 'utf8').digest('hex'));
assert.match(headers.authorization, /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/eu-north-1\/bedrock-runtime\/aws4_request, /);
assert.match(headers.authorization, /SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, /);
assert.match(headers.authorization, /Signature=[0-9a-f]{64}$/);

console.log('aws-sigv4 self-check passed');
