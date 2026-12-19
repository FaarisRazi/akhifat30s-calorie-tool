# Setup — voice AI parsing, diary, weight tracking

One thing left to wire up before this goes live:

## 1. Anthropic API key (voice/text parsing + photo recognition) — still needed
Netlify dashboard → Site settings → Environment variables → add
`ANTHROPIC_API_KEY`. Used server-side only, by `netlify/functions/calc.js` and
`netlify/functions/photo.js`. Set it directly in the Netlify dashboard rather
than pasting it in chat — it's a secret, unlike the Supabase key below.

## 1b. AWS Bedrock (optional — routes Claude calls to AWS credits instead of the Anthropic account)
Add these to Netlify env vars to switch `extractFoodItems` (`lib/claude.js`)
over to calling Claude via Bedrock Runtime (`lib/bedrock.js` + a hand-rolled
SigV4 signer in `lib/aws-sigv4.js` — no AWS SDK, this project has no
package.json at all). **Both** `ANTHROPIC_API_KEY` and these must be set;
if the AWS ones are missing, behavior is unchanged (calls go to Anthropic
directly) — this is a safe, additive switch, not a replacement.

- `BEDROCK_ACCESS_KEY_ID` / `BEDROCK_SECRET_ACCESS_KEY` — from a dedicated
  IAM user (e.g. `kcalsay-bedrock`), **not** the root/Builder ID login. Scope
  its policy to `bedrock:InvokeModel` on just the Claude Haiku 4.5 inference
  profile + foundation model ARNs (see chat for the exact policy JSON).
  **Deliberately not named `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`** —
  those names are reserved by the AWS Lambda runtime that Netlify Functions
  run on. Every function execution has its own ambient (and unrelated)
  values for them automatically, which once made this code wrongly think
  Bedrock was configured when nothing had been set — the request then failed
  against Netlify's own backend AWS account instead of any account we
  control. Lost real time tracing that down; never use the `AWS_` prefix for
  anything here.
- `BEDROCK_REGION` — defaults to `eu-north-1` (this AWS account's locked region).
- `BEDROCK_MODEL_ID` — defaults to the confirmed-working
  `eu.anthropic.claude-haiku-4-5-20251001-v1:0` cross-region inference
  profile (not the bare foundation-model ID — this model requires it).

Run `node netlify/functions/lib/aws-sigv4.test.js` after touching the signer
to re-check the encoding logic before trusting it against a real call.

## 2. Supabase (diary + weight history) — done
kcalsay has its own dedicated Supabase project now (`kcalsay`, under the same
DashPrompts org, still on the Free plan — a second free project adds no
cost): anonymous sign-ins enabled, `supabase/schema.sql` run (`weigh_ins` +
`diary_entries` tables, RLS policies), and the Project URL + publishable key
are in `index.html`.

(Earlier this reused the `dashprompts` project directly, which turned out to
break: that project's own `handle_new_user()` trigger inserts a row into
`public.profiles(id, email)` on every new `auth.users` row, and anonymous
users have no email — so every anonymous sign-in failed with "Database error
creating anonymous user". Moved to a separate project instead of patching
another app's trigger.)

Without the Anthropic key, every `/api/*` call fails (there's no deterministic
fallback anymore — the old regex parser was removed). The diary/weight UI
itself doesn't need it; only the food lookups do.

## What changed
- `netlify/functions/calc.js` now sends the raw dictated/typed text to Claude
  (`claude-haiku-4-5`) to extract structured food items — corrects
  transcription mistakes, recognizes brands ("Almarai milk"), infers
  grams vs ml, handles ~30 items in one submission. Replaces the old
  client-side regex parser entirely.
- `netlify/functions/photo.js` — camera photo → Claude vision names the food
  and estimates a serving, then the same Open Food Facts/fallback lookup.
- `netlify/functions/barcode.js` — barcode → direct Open Food Facts product
  lookup, no AI needed.
- The "Scan barcode or photo" button tries `BarcodeDetector` first (Chrome/
  Android only) and falls back to the photo endpoint everywhere else (iOS
  Safari, desktop).
- **Review/confirm popup**: every voice, photo, or barcode result now opens a
  modal before anything is logged — remove an item the AI got wrong, bump the
  grams with +/- or type an exact number, see calories recompute live, then
  hit Confirm. This replaced trusting the AI's first pass outright.
- Diary entries are grouped into Meal 1–4 (user picks the bucket when saving,
  matching MyFitnessPal/Open NutriTracker's convention rather than fixed
  breakfast/lunch/dinner labels) and persisted per anonymous Supabase user —
  no email, no password.
- Buddy message: a line after each log, plus a "welcome back" greeting on
  return visits showing what's logged today so far — copy-level only, no
  mascot art or streak state yet.
- **Weight tracking removed for now** (per your call to scope this to pure
  calorie tracking) — the `weigh_ins` table and RLS policy in
  `supabase/schema.sql` are still there, unused, ready for whenever weight-loss
  mode comes back. Re-adding the UI widget is a small, contained change
  whenever you want it.

## Not built yet (by design, see conversation)
- Daily calorie **target** (TDEE from height/weight/age) — out of scope along
  with weight-loss mode for now.
- Streak/mascot-state buddy (Finch-style "the creature needs you to keep
  logging") — the lightweight copy-only buddy is in; the fuller mechanic needs
  streak tracking and real mascot states, scoped separately if you want it.
- Native app wrapper (Capacitor) — this is still a website. Wrapping it for
  app-store distribution is a separate, later step once the web features are
  solid.
- Billing/paywall — nothing gates any feature yet; see the premium-vs-free
  discussion in conversation before building this.
