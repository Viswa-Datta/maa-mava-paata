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
  useTrends: z.boolean().optional().default(true),
  lyricVibe: z.enum(["genz", "millennial", "timeless"]).optional().default("genz"),
});
export type Brief = z.infer<typeof BriefSchema>;

// ---------- Model outputs ----------
export const ConceptSchema = z.object({
  working_title: z.string(),
  central_image: z.string(),
  emotion_arc: z.string(),
  hook_idea: z.string(),
  story_beats: z.array(z.string()),
  story_spine: z.string(),
  section_plan: z.array(
    z.object({
      section_id: z.string(),
      purpose: z.string(),
      what_happens: z.string(),
      emotion: z.string(),
      key_image: z.string(),
      link_from_previous: z.string(),
    }),
  ),
  vocabulary_palette: z.array(z.string()),
  modern_details: z.array(z.string()),
  trends_used: z.array(z.string()),
});
export type Concept = z.infer<typeof ConceptSchema>;

export const HookSchema = z.object({
  telugu: z.string(),
  roman: z.string(),
  why: z.string(),
  catchy: z.number(),
  singable: z.number(),
  repeatable: z.number(),
  fresh: z.number(),
});
export const HooksSchema = z.object({ hooks: z.array(HookSchema) });
export type Hook = z.infer<typeof HookSchema>;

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

export const CritiqueSchema = z.object({
  scores: z.object({
    hook_strength: z.number(),
    prasa_rhyme: z.number(),
    singability: z.number(),
    natural_telugu: z.number(),
    meter_consistency: z.number(),
    theme_unity: z.number(),
    code_mix_placement: z.number(),
    originality: z.number(),
    relatability: z.number(),
    flow_coherence: z.number(),
  }),
  sounds_like_existing_song: z.boolean(),
  similarity_note: z.string(),
  weak_lines: z.array(
    z.object({
      section_id: z.string(),
      line_index: z.number(),
      problem: z.string(),
      fix_hint: z.string(),
    }),
  ),
  overall_note: z.string(),
});
export type Critique = z.infer<typeof CritiqueSchema>;

export const MusicStyleSchema = z.object({
  genre: z.string(),
  tempo_bpm: z.number(),
  instruments: z.array(z.string()),
  vocal: z.string(),
  mood: z.string(),
  description: z.string(),
});
export type MusicStyle = z.infer<typeof MusicStyleSchema>;

export const RevisionSchema = z.object({
  lyrics: LyricsSchema,
  music_style: MusicStyleSchema,
  changes_made: z.array(z.string()),
});

export const SectionRewriteSchema = z.object({ section: SectionSchema });

export type SongRow = {
  id: string;
  user_id: string;
  title: string;
  brief: Brief;
  concept: Concept | null;
  hook_options: Hook[] | null;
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
