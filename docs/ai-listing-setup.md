# AI listing assistant setup

On the sell form (`/listings/new`), after the seller's photos finish uploading, the app can analyze them
and fill in the title, category, price, condition and description automatically. The seller can edit every
field before posting.

The feature is optional and turns on only when `GEMINI_API_KEY` is set. Without it, the sell form works
exactly as before and no AI UI is shown.

## Setup

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Add these to `.env` (and to the Vercel project for previews/production):

   ```bash
   GEMINI_API_KEY="your-key"
   GEMINI_MODEL=""   # optional; defaults to gemini-3.5-flash-lite
   ```

3. Restart `npm run dev`.

## How it works

- The prompt lives in `src/constants/listing-ai.ts` (`LISTING_AI_PROMPT`). It asks for English listing text
  and JSON with the five fields; the app's fixed category slugs and condition levels are added to it.
- `src/lib/listings/ai-actions.ts` (`suggestListingFromPhotos`) is the Server Action the form calls:
  - Logged-in seller who is allowed to post (Kakao linked when Kakao keys are set), not suspended
  - Only the seller's own uploaded photo keys (`listings/<userId>/…`), up to 5
  - Rate limit `listingAi` (10 per day per user, `src/constants/rate-limits.ts`)
  - Reads the small thumbnails from storage (`getObject`) and sends them inline to Gemini
- `src/lib/listings/ai.ts` calls the Gemini REST API with `responseMimeType: "application/json"` and a
  response schema, then validates the result in `ai-suggestion.ts` (field lengths, price clamp, category
  and condition mapping).
- The form (`ListingForm.tsx`) runs it automatically once the first upload batch finishes; fields the
  seller already typed are kept. A "Fill again" button re-runs it and replaces the five fields.

## Model choice

`gemini-3.5-flash-lite` is the default because of the free-tier limits: on the current Gemini free plan it
gets 15 RPM / 250K TPM / 500 requests per day, while the full Flash models (3.6, 3.8, 3.x Flash, Helium,
4 Hydrogen) are capped at 5 RPM / 20 requests per day — too few for auto-fill. `gemini-3.1-flash-lite` has
the same quota and works as a drop-in alternate via `GEMINI_MODEL`; the newer 3.5 Flash Lite is preferred.

## Notes

- Listing text is generated in English, matching the app UI (even when the photos show Korean text or packaging).
- Photos are sent to Google's Gemini API for the request. `src/constants/legal/privacy.ts` lists Google
  as a service provider; update the policy notice per the repo rules before enabling it in production.
- No extra npm package is needed (plain `fetch`).
