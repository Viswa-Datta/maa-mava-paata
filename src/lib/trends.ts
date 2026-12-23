import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { generateGrounded } from "./gemini";

/** A current, relatable moment the lyricist may borrow as flavour. */
export const TrendSchema = z.object({
  title: z.string(),
  why_relatable: z.string(),
  song_image: z.string(),
  audience: z.string().optional().default(""),
});
export type Trend = z.infer<typeof TrendSchema>;

const MAX_AGE_HOURS = 12;

const TREND_PROMPT = `You are a culture scout for a Telugu film-song lyricist.
Search the web for what is happening RIGHT NOW (last 2–3 weeks). Find 12 relatable,
song-worthy moments, moods and conversations:
- 6 from young Telugu people's lives (Hyderabad, Vizag, Vijayawada, Warangal, small towns,
  and Telugu people abroad in the US/UK/Australia): festivals and seasons, college and job
  life, tech/AI and work culture, cricket and sports buzz, food, travel, money worries,
  dating and friendship culture, social media trends, weather.
- 6 global youth-culture moments that Telugu Gen-Z and millennials also feel
  (technology, internet trends, big sports events, space/science, climate, work culture).

Rules:
- Feelings and situations, not headlines. Each must work as a lyric image.
- No tragedies, crimes, deaths, disasters, wars, or partisan politics.
- No real people's names, no film or song titles, no brand names.

Return ONLY a JSON array inside a \`\`\`json code block, each item:
{"title": "...", "why_relatable": "one line", "song_image": "one concrete visual a lyric could use", "audience": "telugu | global"}`;

function parseTrends(text: string): Trend[] {
  const block = text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? text;
  const start = block.indexOf("[");
  const end = block.lastIndexOf("]");
  if (start < 0 || end < 0) return [];
  try {
    const arr = JSON.parse(block.slice(start, end + 1));
    return z.array(TrendSchema).parse(arr).slice(0, 15);
  } catch {
    return [];
  }
}

/** Returns cached trends (≤12h old) or fetches fresh ones. Never throws. */
export async function getTrends(supabase: SupabaseClient): Promise<Trend[]> {
  try {
    const since = new Date(Date.now() - MAX_AGE_HOURS * 3600 * 1000).toISOString();
    const { data: cached } = await supabase
      .from("trend_snapshots")
      .select("items")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (cached?.items && Array.isArray(cached.items) && cached.items.length) {
      return cached.items as Trend[];
    }

    const { text, sources } = await generateGrounded(TREND_PROMPT);
    const items = parseTrends(text);
    if (items.length) {
      await supabase.from("trend_snapshots").insert({ items, sources: sources.slice(0, 20) });
    }
    return items;
  } catch (e) {
    console.warn("[trends] unavailable:", e instanceof Error ? e.message : e);
    return [];
  }
}

export function formatTrends(trends: Trend[]): string {
  if (!trends.length) return "";
  return (
    "WHAT'S HAPPENING NOW (from this week's trend radar). Use AT MOST 1–2 that genuinely fit the story, " +
    "woven in as a natural image or situation — never as a news report, and skip them all if none fit:\n" +
    trends.map((t, i) => `[T${i + 1}] ${t.title} — ${t.why_relatable} (image: ${t.song_image})`).join("\n")
  );
}
