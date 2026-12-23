import { generateJSON } from "./gemini";
import { MIX_RULE, RULEBOOK, describeBrief } from "./rulebook";
import { modernPalette } from "./modernLife";
import {
  ConceptSchema,
  CritiqueSchema,
  HooksSchema,
  LyricsSchema,
  RevisionSchema,
  SectionRewriteSchema,
  type Brief,
  type Concept,
  type Critique,
  type Hook,
  type Lyrics,
  type MusicStyle,
  type Section,
} from "./types";

export type PipelineStep = "concept" | "hooks" | "draft" | "critique" | "revise";

export const STEP_LABELS: Record<PipelineStep, string> = {
  concept: "Planning the song idea",
  hooks: "Writing 5 hook options and picking the catchiest",
  draft: "Writing the full lyrics",
  critique: "Checking rhyme, meter, singability, originality",
  revise: "Polishing weak lines + designing the music",
};

const hookScore = (h: Hook) => h.catchy * 1.4 + h.singable * 1.2 + h.repeatable + h.fresh;

export type PipelineResult = {
  concept: Concept;
  hooks: Hook[];
  lyrics: Lyrics;
  critique: Critique;
  musicStyle: MusicStyle;
};

export async function runPipeline(
  brief: Brief,
  inspiration: string,
  onStep: (step: PipelineStep, data?: unknown) => void,
): Promise<PipelineResult> {
  const briefText = describeBrief(brief);
  const mixRule = `Language-mix rule: ${MIX_RULE[brief.mix]}`;

  // 1. Concept
  onStep("concept");
  const concept = await generateJSON({
    system: RULEBOOK,
    schema: ConceptSchema,
    temperature: 1.0,
    prompt: `Plan an original Telugu film-style song.

${briefText}
${mixRule}
${inspiration}

Return a concept: a working title (Telugu), ONE central image the whole song orbits,
the emotion arc (start → end), the hook idea in English, 3–5 story beats
(pallavi + each charanam), and a palette of 10–15 fresh Telugu words/phrases that fit
the metaphor world (no clichés like plain "అందం", "ప్రేమ" unless paired freshly).
Also give story_spine: 2–3 sentences of the full narrative (who, situation, what changes from
first to last pallavi). Then section_plan: one entry per section in singing order (ids: "I"
optional intro, "P" pallavi, "A" optional anupallavi, "C1", "C2", "R" optional rap, "O" optional
outro) with its purpose, what_happens, emotion, key_image and link_from_previous (how it
continues from the section before and leads into the next).
Also list modern_details: 3–6 concrete present-day details the song will live in
(empty if the vibe is timeless or devotional), and trends_used: the titles of any
trend-radar items you chose (0–2; empty if none truly fit).`,
  });

  // 2. Hooks
  onStep("hooks", { concept });
  const { hooks } = await generateJSON({
    system: RULEBOOK,
    schema: HooksSchema,
    temperature: 1.1,
    prompt: `Song concept: ${JSON.stringify(concept)}
${briefText}
${mixRule}

Write 5 DIFFERENT pallavi hook options (2–6 words each, Telugu script, plus romanization).
Use different techniques: vivid image, direct address, sound-play/onomatopoeia,
surprising word pair, call-and-response. None may resemble a known film song hook.
Score each honestly 1–10 for catchy, singable, repeatable, fresh, and say why in one line.`,
  });
  const ranked = [...hooks].sort((a, b) => hookScore(b) - hookScore(a));
  const best = ranked[0];

  // 3. Draft
  onStep("draft", { hooks: ranked });
  const draft = await generateJSON({
    system: RULEBOOK,
    schema: LyricsSchema,
    temperature: 0.95,
    prompt: `Write the complete song. Follow the story spine and section plan EXACTLY: each section does its
planned job, each line follows from the previous line, the recurring motif returns, and every
charanam's last line leads back into the pallavi hook. Before finalizing, read the song top to
bottom as one story; rewrite any line that feels random or could be swapped with another.

Concept: ${JSON.stringify(concept)}
Chosen hook (must appear in the pallavi, ideally as its first or last line): ${best.telugu} (${best.roman})
Modern details to weave in (one or more per charanam): ${concept.modern_details.join("; ") || "none — keep it timeless"}
${briefText}
${mixRule}
${inspiration}

Output format:
- sections: unique sections only, each with an id: "I" intro (optional), "P" pallavi,
  "A" anupallavi (optional), "C1", "C2" charanams, "R" rap bit (only if mix is heavy and genre fits),
  "O" outro (optional). Each has type, a short English label, and lines.
- arrangement: the sung order using ids, e.g. ["P","C1","P","C2","P","O"]. Pallavi repeats here,
  do not duplicate it in sections.
- Every line: Telugu script, romanization, honest syllable count, short English meaning.
- Singers: if duet, prefix lines with "(M)" / "(F)" / "(Both)" inside the English meaning, not in the lyric.`,
  });

  // 4. Critique
  onStep("critique", { draft });
  const critique = await generateJSON({
    system:
      RULEBOOK +
      "\nYou are now the strict music director reviewing a lyricist's draft. Be demanding and specific.",
    schema: CritiqueSchema,
    temperature: 0.3,
    prompt: `Review this draft against every rule in the rulebook and the brief.

Brief:
${briefText}
${mixRule}

Draft:
${JSON.stringify(draft)}

Score 1–10 for each dimension (relatability = would today's listener feel "this is my life", judged against the lyric vibe). Set sounds_like_existing_song=true if ANY line or the hook
closely resembles a known Telugu (or Hindi/Tamil) film song, and explain in similarity_note.
flow_coherence = does it tell ONE connected story, with each line following from the one before and
each section doing a clear job? Be strict: any line that feels random, disconnected, rhyme-filler,
or that breaks point of view must be listed as a weak line with problem starting "DISCONNECTED:".
List the weakest lines (up to 10) with section_id, 0-based line_index, the problem and a fix hint.`,
  });

  // 5. Revise + music design
  onStep("revise", { critique });
  const revision = await generateJSON({
    system: RULEBOOK,
    schema: RevisionSchema,
    temperature: 0.8,
    prompt: `Revise the song using the music director's notes. Keep what works (especially a strong hook),
fix every weak line, replace anything that resembles an existing song, keep the same section ids.
Fix every "DISCONNECTED" line first: rewrite it so it follows from the line before and leads into
the next, inside the story spine. Then read the whole song once more as one continuous story.
Story spine: ${concept.story_spine}
Section plan: ${JSON.stringify(concept.section_plan)}

Brief:
${briefText}
${mixRule}

Draft:
${JSON.stringify(draft)}

Review notes:
${JSON.stringify(critique)}

Also design the music: genre, tempo_bpm, instruments (6–10, use Indian instruments where fitting),
vocal description (gender, tone, written as Indian Telugu film playback singers, e.g. "soft melodious male Telugu playback voice and bright female Telugu playback voice"), mood, and a one-paragraph English production description
suitable for an AI music model (no artist or film names).`,
  });

  return {
    concept,
    hooks: ranked,
    lyrics: revision.lyrics,
    critique,
    musicStyle: revision.music_style,
  };
}

/**
 * Converts English/Hindi words that were written in Telugu script back into
 * Latin / Devanagari, so the singer pronounces them correctly. Changes nothing else.
 */
export async function fixScripts(lyrics: Lyrics): Promise<Lyrics> {
  const fixed = await generateJSON({
    system:
      "You are a meticulous Telugu lyrics editor. You only change the SCRIPT of non-Telugu words; you never change meaning, order, or any Telugu word.",
    schema: LyricsSchema,
    temperature: 0.1,
    prompt: `In these song lyrics, find every English word written in Telugu script (e.g. బేబీ, లవ్, హార్ట్, డాన్స్, ఫీలింగ్)
and rewrite it in normal English spelling (baby, love, heart, dance, feeling). Find every Hindi word written in Telugu
script (e.g. జాన్, దిల్, ప్యార్) and rewrite it in Devanagari (जान, दिल, प्यार).
Keep English words that are fully absorbed into everyday Telugu and said the Telugu way (బస్సు, ఫోను) unchanged.
Do not change any Telugu word, punctuation, line order, section ids, labels, arrangement, syllables or meanings.
In "roman", make sure English words use normal English spelling.

Lyrics:
${JSON.stringify(lyrics)}`,
  });
  // Safety: keep the original structure if the model changed it.
  const sameShape =
    fixed.sections.length === lyrics.sections.length &&
    fixed.sections.every((s, i) => s.id === lyrics.sections[i].id && s.lines.length === lyrics.sections[i].lines.length);
  if (!sameShape) throw new Error("Couldn't fix spellings safely — please try again.");
  return { ...lyrics, sections: fixed.sections };
}

/** Rewrites one section, keeping the rest of the song in mind. */
export async function rewriteSection(opts: {
  brief: Brief;
  concept?: Partial<Concept> | null;
  lyrics: Lyrics;
  sectionId: string;
  instruction?: string;
}): Promise<Section> {
  const target = opts.lyrics.sections.find((s) => s.id === opts.sectionId);
  if (!target) throw new Error("Section not found");
  const { section } = await generateJSON({
    system: RULEBOOK,
    schema: SectionRewriteSchema,
    temperature: 1.0,
    prompt: `Here is a full song:
${JSON.stringify(opts.lyrics)}

Brief:
${describeBrief(opts.brief)}
Language-mix rule: ${MIX_RULE[opts.brief.mix]}
${modernPalette(opts.brief)}
${opts.concept?.story_spine ? `Story spine: ${opts.concept.story_spine}` : ""}
${opts.concept?.section_plan ? `Section plan: ${JSON.stringify(opts.concept.section_plan)}` : ""}

Rewrite ONLY section "${target.id}" (${target.label}). Keep its id and type, keep a similar
number of lines and syllable counts so it fits the same tune, keep rhyme with the rest of the song.
It must stay connected: continue the story from the section sung before it, lead into the one
after it (charanams must lead back into the pallavi hook), keep the same point of view, metaphor
world and recurring motif, and make every line follow from the one before.
${target.type === "pallavi" ? "This is the pallavi: keep a strong, repeatable hook." : ""}
${opts.instruction ? `User's instruction: ${opts.instruction}` : "Make it fresher and catchier."}`,
  });
  return { ...section, id: target.id, type: target.type };
}
