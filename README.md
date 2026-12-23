# మా మావ పాట · Maa Mava Paata

AI app that writes **original, catchy Telugu film-style songs** (1990s → today styles) and sings them.
It blends in English/Hindi "bits" only where they sound good, like Telugu film songs do.

No film lyrics or recordings are stored, used or copied. 

## How a song is made

1. **The moment**: the request is narrowed to one small scene (who sings, to whom, what just happened)
2. **Choruses**: several 4-line choruses for that scene, each on a different idea. **You pick one or edit it.**
3. **Verses**: written around your chorus; both verses share one tune
4. **Fresh reader**: a separate pass sees only the Telugu, says what each line literally means, and flags anything a native speaker would frown at. Flagged lines are rewritten and read again
5. **Music**: style brief for the singing model

The writing brief is in `src/lib/songcraft.ts` and is short on purpose. The best way to improve it is to swap in example choruses and verses you wrote yourself.
Try the writing without the website: `npm run try:song -- sad 1`

Then you can edit lines, **regenerate one section**, and generate audio on **fal.ai** with
MiniMax Music 2.6, Google Lyria 3 Pro or ElevenLabs Music, sending the lyrics in Telugu script or romanized. Compare the takes.

## Stack
Next.js 16 (App Router) · Supabase (auth, Postgres + pgvector, Storage) · Google Gemini · fal.ai · Tailwind 4

## Setup (about 15 minutes)

1. **Supabase**: create a project (the free tier is fine). In the **SQL editor**, run every file in `supabase/migrations/` in order.
   Under Authentication → URL Configuration, add `http://localhost:3000/auth/callback` and your Vercel URL + `/auth/callback`.
2. **Keys**: `cp .env.example .env.local` and fill in:
   - Supabase URL, anon key and service-role key (Project Settings → API)
   - `GEMINI_API_KEY` from https://aistudio.google.com/apikey
   - `FAL_KEY` from https://fal.ai/dashboard/keys (add a few dollars of credit; each song costs roughly $0.08–$0.80)
3. **Install and seed**
   ```bash
   npm install
   npm run seed:literature   # loads data/literature/*.json with embeddings
   npm run dev
   ```
4. **Deploy**: import the repo in Vercel and add the same env vars (except the service-role key, which isn't needed at runtime).

## Adding more literature
Add JSON files to `data/literature/` in the same shape as `starter.json`, then run `npm run seed:literature` again (it upserts by `slug`).
Only add **public-domain** works. In India, copyright lasts 60 years after the author's death,
so poets like Sri Sri are still protected. Check every passage against a reliable source such as
[te.wikisource.org](https://te.wikisource.org) before adding it.

## Cost guard
`AUDIO_DAILY_LIMIT` (default 10) caps audio generations per user per 24 hours.

## Key files
- `src/lib/songcraft.ts`: the lyricist's brief, examples, language rules and syllable checks
- `src/lib/rulebook.ts`: instrument and era sound maps
- `src/lib/pipeline.ts`: the Gemini writing steps and section rewrite
- `src/lib/music.ts`: fal.ai model adapters (prompt, lyrics tags, ElevenLabs composition plan)
- `src/app/api/songs/*`: streaming create, edit, regenerate, audio takes + polling
