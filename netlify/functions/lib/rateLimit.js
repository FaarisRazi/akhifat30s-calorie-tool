// Per-user daily cap on the Claude-calling endpoints, backed by Supabase
// (supabase/schema.sql: api_usage table + increment_api_usage() RPC). Plain
// REST (PostgREST) via fetch -- no supabase-js dependency needed server-side,
// consistent with the rest of these functions.
//
// Public by design, same as the client-side constants in index.html -- not
// secrets, protected by RLS, not by being hidden.
const SUPABASE_URL = 'https://eztrsbqgvfdribmxflty.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable__gBGC_NbTC3WYNhVDyu6bQ_ZruJ9tEd';

const DAILY_LIMIT = 50;

// Fails OPEN, not closed: a rate-limit glitch (network error, missing token,
// Supabase misconfigured) should never be the reason a real user's log fails.
// This is an abuse guard, not an auth gate -- the endpoint still works for
// anyone Supabase isn't configured for or who isn't signed in yet.
async function checkAndIncrementUsage(authHeader) {
  if (!authHeader) return { ok: true };

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/increment_api_usage`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    if (!res.ok) return { ok: true };
    const count = await res.json();
    return { ok: count <= DAILY_LIMIT, count };
  } catch {
    return { ok: true };
  }
}

module.exports = { checkAndIncrementUsage, DAILY_LIMIT };
