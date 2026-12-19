// Minimal AWS Signature Version 4 signer for a single POST request with a
// JSON body -- just enough to call Bedrock Runtime's InvokeModel without
// pulling in the AWS SDK (this project has no package.json/dependencies at
// all; adding one for this alone would be a bigger change than the feature).
// Algorithm: https://docs.aws.amazon.com/IAM/latest/UserGuide/create-signed-request.html

const crypto = require('crypto');

// AWS's UriEncode: percent-encode everything except A-Z a-z 0-9 - . _ ~.
// encodeURIComponent already does almost this, except it leaves ! ' ( ) *
// unescaped, so those need an extra pass.
function uriEncode(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

// Encode each path segment but keep '/' as a literal separator.
function canonicalUri(path) {
  return path.split('/').map(uriEncode).join('/');
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

// Signs a POST request and returns the headers to send alongside it.
// `path` is the literal (unencoded) request path, e.g. "/model/foo:0/invoke".
function signRequest({ method = 'POST', host, path, region, service, body, accessKeyId, secretAccessKey, sessionToken, contentType = 'application/json' }) {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // YYYYMMDDTHHMMSSZ
  const dateStamp = amzDate.slice(0, 8); // YYYYMMDD
  const payloadHash = sha256Hex(body);

  const headers = {
    host,
    'content-type': contentType,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
  };
  if (sessionToken) headers['x-amz-security-token'] = sessionToken;

  const sortedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = sortedHeaderNames.map((name) => `${name}:${String(headers[name]).trim()}`).join('\n') + '\n';
  const signedHeaders = sortedHeaderNames.join(';');

  const canonicalRequest = [
    method,
    canonicalUri(path),
    '', // no query string
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  headers.authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return headers;
}

module.exports = { signRequest, uriEncode, canonicalUri };
