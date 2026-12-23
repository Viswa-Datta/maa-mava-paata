import { createFalClient } from "@fal-ai/client";
import type { Lyrics, MusicStyle, Section } from "./types";

export const MUSIC_MODELS = {
  "fal-ai/minimax-music/v2.6": {
    label: "MiniMax Music 2.6",
    note: "Your lyrics + style prompt, ~$0.15/song. Good first choice.",
  },
  "fal-ai/lyria3/pro": {
    label: "Google Lyria 3 Pro",
    note: "Up to ~3 min, lyrics passed inside the prompt, ~$0.08/song.",
  },
  "fal-ai/elevenlabs/music": {
    label: "ElevenLabs Music",
    note: "Licensed training data, section-by-section plan, ~$0.80/min.",
  },
} as const;
export type MusicModelId = keyof typeof MUSIC_MODELS;
export const isMusicModel = (m: string): m is MusicModelId => m in MUSIC_MODELS;

export type Script = "telugu" | "roman";

export function falClient() {
  if (!process.env.FAL_KEY) throw new Error("FAL_KEY is not set");
  return createFalClient({ credentials: process.env.FAL_KEY });
}

const TAG: Record<Section["type"], string> = {
  intro: "[Intro]",
  pallavi: "[Chorus]",
  anupallavi: "[Pre-Chorus]",
  charanam: "[Verse]",
  bridge: "[Bridge]",
  rap: "[Rap]",
  outro: "[Outro]",
};

function lineText(l: { telugu: string; roman: string }, script: Script) {
  return script === "telugu" ? l.telugu : l.roman;
}

/** Sections in sung order (pallavi repeats as arranged). */
export function arranged(lyrics: Lyrics): Section[] {
  const byId = new Map(lyrics.sections.map((s) => [s.id, s]));
  const order = lyrics.arrangement.length ? lyrics.arrangement : lyrics.sections.map((s) => s.id);
  return order.map((id) => byId.get(id)).filter((s): s is Section => Boolean(s));
}

export function lyricsAsTaggedText(lyrics: Lyrics, script: Script): string {
  return arranged(lyrics)
    .map((s) => `${TAG[s.type]}\n${s.lines.map((l) => lineText(l, script)).join("\n")}`)
    .join("\n\n");
}

/**
 * The voice description goes FIRST: music models weight the start of the prompt most,
 * and without it they default to a Western pop voice singing Telugu with an accent.
 */
export const INDIAN_VOICE =
  "South Indian Telugu film playback singers (Tollywood), native Telugu speakers from Andhra Pradesh and Telangana. " +
  "Authentic Indian vocal timbre and diction with Carnatic-style gamakas and meends, retroflex consonants (ట, డ, ణ) " +
  "and long vowels sung the Telugu way. Not a Western, American or European pop voice; no foreign accent on the Telugu words.";

/** Tells the singer how to pronounce mixed-language lyrics. */
export function languageNote(lyrics: Lyrics, script: Script): string {
  const all = lyrics.sections.flatMap((s) => s.lines.map((l) => l.telugu)).join(" ");
  const hasEnglish = /[A-Za-z]{2,}/.test(all);
  const hasHindi = /[\u0900-\u097F]/.test(all);
  if (!hasEnglish && !hasHindi) return "";
  if (script === "telugu") {
    return [
      "Language: mainly Telugu.",
      hasEnglish ? "Words written in English (Latin) letters are English: sing them with clear, natural English pronunciation, not a Telugu accent." : "",
      hasHindi ? "Words written in Devanagari are Hindi: sing them with natural Hindi pronunciation." : "",
      "Everything in Telugu script is sung in native Telugu.",
    ].filter(Boolean).join(" ");
  }
  return "Language: mainly Telugu with some English and Hindi words; sing English words with clear natural English pronunciation.";
}

export function stylePrompt(style: MusicStyle, langNote = ""): string {
  return [
    `Vocals: ${INDIAN_VOICE} ${style.vocal}.`,
    langNote,
    `Genre: Telugu cinema song (Tollywood), ${style.genre}, Indian film music production.`,
    `${Math.round(style.tempo_bpm)} BPM.`,
    `Instruments: ${style.instruments.join(", ")}.`,
    `Mood: ${style.mood}.`,
    style.description,
  ].join(" ");
}

/** Builds the model-specific input. */
export function buildInput(model: MusicModelId, lyrics: Lyrics, style: MusicStyle, script: Script) {
  const prompt = stylePrompt(style, languageNote(lyrics, script));

  if (model === "fal-ai/minimax-music/v2.6") {
    return {
      prompt: prompt.slice(0, 2000),
      lyrics: lyricsAsTaggedText(lyrics, script).slice(0, 3500),
      is_instrumental: false,
    };
  }

  if (model === "fal-ai/lyria3/pro") {
    return {
      prompt: `${prompt}\n\nSing these exact lyrics in Telugu, following the section order:\n\n${lyricsAsTaggedText(lyrics, script)}`,
    };
  }

  // ElevenLabs: section-by-section composition plan
  const sections = arranged(lyrics).map((s, i) => {
    const lines = s.lines.map((l) => lineText(l, script).slice(0, 200));
    const est = lines.reduce((ms, l) => ms + Math.max(2500, l.length * 160), 0) + 2000;
    return {
      section_name: `${s.label || s.type} ${i + 1}`.slice(0, 100),
      positive_local_styles:
        s.type === "pallavi"
          ? ["catchy hook", "full arrangement", "native Telugu playback vocals"]
          : s.type === "rap"
            ? ["rhythmic rap delivery", "beat-driven"]
            : ["native Telugu playback vocals", "melodic verse"],
      negative_local_styles: [],
      duration_ms: Math.min(120000, Math.max(3000, est)),
      lines,
    };
  });
  return {
    composition_plan: {
      positive_global_styles: [
        "Telugu film song (Tollywood)",
        "South Indian Telugu playback singer, native Telugu pronunciation",
        "Indian vocal ornaments (gamakas)",
        style.genre,
        `${Math.round(style.tempo_bpm)} BPM`,
        style.vocal,
        style.mood,
        ...style.instruments.slice(0, 6),
        ...(languageNote(lyrics, script) ? ["English words sung with natural English pronunciation"] : []),
      ],
      negative_global_styles: ["Western pop vocal", "American accent", "European accent", "English accent on Telugu words", "low quality"],
      sections,
    },
    respect_sections_durations: false,
  };
}
