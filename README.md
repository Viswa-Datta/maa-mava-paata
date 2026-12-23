# మా మావ పాట · Maa Mava Paata

AI app that writes **original, catchy Telugu film-style songs** (1990s → today styles) and sings them.
It blends in English/Hindi "bits" only where they sound good, like Telugu film songs do.

No film lyrics or recordings are stored, used or copied. Catchiness comes from a songwriting **rulebook**
(`src/lib/rulebook.ts`) and a 5-step writing pipeline.

## How a song is made

1. **Concept**: central image, emotion arc, story beats, word palette
2. **Hooks**: 5 pallavi hook options, scored (catchy / singable / repeatable / fresh); the best one wins
3. **Draft**: full song (pallavi, charanams, optional rap bit), with Telugu script, romanization, syllable counts and meaning
4. **Critique**: a strict "music director" scores rhyme, meter, singability and originality, and flags any line that sounds like an existing song
5. **Revise**: fixes weak lines and designs the music (genre, BPM, instruments, vocals)

Before step 1, the lyricist gets **context that makes the song feel like now**:
- a **modern-life palette** (`src/lib/modernLife.ts`): today's places, phone life, work and money, love, festivals and slang, picked to suit the brief and the chosen **lyric vibe** (Gen-Z / Millennial / Timeless)
- the **trend radar** (`src/lib/trends.ts`): Gemini with Google Search finds what young Telugu people and the world are talking about this week. It's cached in `trend_snapshots` for 12 hours, and at most 1–2 trends are used per song.
- optionally, imagery from **public-domain** Telugu literature (Annamayya, Vemana, Tyagaraja…) via vector search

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
- `src/lib/rulebook.ts`: songwriting rules, instrument/era sound maps, code-mix rules (tune this file to improve the app's taste)
- `src/lib/pipeline.ts`: the 5-step Gemini pipeline and section rewrite
- `src/lib/music.ts`: fal.ai model adapters (prompt, lyrics tags, ElevenLabs composition plan)
- `src/app/api/songs/*`: streaming create, edit, regenerate, audio takes + polling
