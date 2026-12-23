import { z } from "zod";

// ---------- Brief (what the user fills in) ----------
export const SITUATIONS = {
  hero_intro: "Hero intro / mass song",
  love_duet: "Love duet (melody)",
  first_love: "First love / crush",
  breakup: "Breakup / sad song",
  folk_jatara: "Folk / jatara celebration",
  wedding: "Wedding / pelli song",
  party: "Party / item number",
  friendship: "Friendship / motivational",
  devotional: "Devotional / bhakti",
  mother: "Amma / family emotion",
  lullaby: "Lullaby (jola paata)",
} as const;

export const ERAS = {
  nineties_melody: "90s melody (live strings, flute, tabla/mridangam)",
  twothousands_mass: "2000s mass (dappu loops, synth brass, techno fusion)",
  twentytens_modern: "2010s modern (EDM, trap hats, catchy English hooks)",
  current_panindia: "Current pan-India (big cinematic, choirs, folk + trap)",
  pure_folk: "Pure village folk (rustic, acoustic)",
  classical: "Carnatic-touched classical",
} as const;

export const MIX_LEVELS = {
  pure: "Pure Telugu (no other language)",
  light: "Light mix (a few English words in the hook)",
  heavy: "Heavy mix (English hook line, Hindi punch words, English rap bit)",
} as const;

export const SINGERS = {
  male: "Male solo",
  female: "Female solo",
  duet: "Male + female duet",
  group: "Group / chorus",
} as const;

export const BriefSchema = z.object({
  situation: z.enum(Object.keys(SITUATIONS) as [keyof typeof SITUATIONS, ...(keyof typeof SITUATIONS)[]]),
  era: z.enum(Object.keys(ERAS) as [keyof typeof ERAS, ...(keyof typeof ERAS)[]]),
  mix: z.enum(Object.keys(MIX_LEVELS) as [keyof typeof MIX_LEVELS, ...(keyof typeof MIX_LEVELS)[]]),
  singers: z.enum(Object.keys(SINGERS) as [keyof typeof SINGERS, ...(keyof typeof SINGERS)[]]),
  theme: z.string().min(3).max(1500),
  mood: z.string().max(200).optional().default(""),
  notes: z.string().max(800).optional().default(""),
  useLiterature: z.boolean().optional().default(false),
  useTrends: z.boolean().optional().default(false),
  lyricVibe: z.enum(["genz", "millennial", "timeless"]).optional().default("genz"),
});
export type Brief = z.infer<typeof BriefSchema>;

// ---------- Model outputs ----------
/** Song plan. Old songs carry other fields too, so everything read by the UI is optional. */
export type Concept = {
  story_spine?: string;
  scene_telugu?: string;
};

/** Older songs only: short hook ideas. */
export type Hook = { telugu: string; roman: string; why: string };

/** A line as the lyricist returns it; syllables are counted in code, not guessed. */
export const DraftLineSchema = z.object({
  singer: z.enum(["M", "F", "Both"]),
  telugu: z.string(),
  roman: z.string(),
  meaning: z.string(),
});
export type DraftLine = z.infer<typeof DraftLineSchema>;

export const SceneSchema = z.object({
  story_english: z.string(),
  story_telugu: z.string(),
});
export type Scene = z.infer<typeof SceneSchema>;

export const ChorusSchema = z.object({ idea: z.string(), lines: z.array(DraftLineSchema) });
export type Chorus = z.infer<typeof ChorusSchema>;
export const ChorusSetSchema = z.object({ scene: SceneSchema, choruses: z.array(ChorusSchema) });
export type ChorusSet = z.infer<typeof ChorusSetSchema>;

export const VersesSchema = z.object({
  title: z.string(),
  title_roman: z.string(),
  verse1: z.array(DraftLineSchema),
  lead_in: z.array(DraftLineSchema),
  verse2: z.array(DraftLineSchema),
  ending: z.array(DraftLineSchema),
});

/** What an independent reader, shown only the Telugu, understands. */
export const ReaderSchema = z.object({
  lines: z.array(
    z.object({ n: z.number(), literal_english: z.string(), ok: z.boolean(), problem: z.string() }),
  ),
  what_the_song_says: z.string(),
});

export const RepairSchema = z.object({
  fixes: z.array(DraftLineSchema.extend({ n: z.number() })),
});
export const DraftLinesSchema = z.object({ lines: z.array(DraftLineSchema) });

export const LineSchema = z.object({
  telugu: z.string(),
  roman: z.string(),
  syllables: z.number(),
  meaning: z.string(),
});
export type Line = z.infer<typeof LineSchema>;

export const SECTION_TYPES = ["intro", "pallavi", "anupallavi", "charanam", "bridge", "rap", "outro"] as const;

export const SectionSchema = z.object({
  id: z.string(),
  type: z.enum(SECTION_TYPES),
  label: z.string(),
  lines: z.array(LineSchema),
});
export type Section = z.infer<typeof SectionSchema>;

export const LyricsSchema = z.object({
  title: z.string(),
  title_roman: z.string(),
  sections: z.array(SectionSchema),
  arrangement: z.array(z.string()),
});
export type Lyrics = z.infer<typeof LyricsSchema>;

/** The reader's report. Songs from before this version hold self-scores instead, which are ignored. */
export type Critique = {
  checked?: boolean;
  reader_summary?: string;
  open_problems?: { line: string; problem: string }[];
  fixed_count?: number;
};

export const MusicStyleSchema = z.object({
  genre: z.string(),
  tempo_bpm: z.number(),
  instruments: z.array(z.string()),
  vocal: z.string(),
  mood: z.string(),
  description: z.string(),
});
export type MusicStyle = z.infer<typeof MusicStyleSchema>;

export const SectionRewriteSchema = z.object({ section: SectionSchema });

export type SongRow = {
  id: string;
  user_id: string;
  title: string;
  brief: Brief;
  concept: Concept | null;
  hook_options: (Hook | Chorus)[] | null;
  lyrics: Lyrics;
  critique: Critique | null;
  music_style: MusicStyle | null;
  created_at: string;
  updated_at: string;
};

export type TakeRow = {
  id: string;
  song_id: string;
  model: string;
  script: "telugu" | "roman";
  fal_request_id: string | null;
  status: "queued" | "processing" | "done" | "failed";
  audio_path: string | null;
  error: string | null;
  created_at: string;
};

export type LiteratureHit = {
  id: number;
  author: string;
  work: string | null;
  title: string;
  text: string;
  notes: string | null;
  similarity?: number;
};
