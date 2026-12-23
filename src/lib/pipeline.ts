import { generateJSON, WRITER_MODELS } from "./gemini";
import { ERA_SOUND, SITUATION_SOUND } from "./rulebook";
import {
  ARRANGEMENT, LANGUAGE_RULE, LYRICIST, copiesExample, countSyllables, hasRepeat, lyricBrief, tuneProblems, withSyllables,
} from "./songcraft";
import {
  ChorusSetSchema, DraftLinesSchema, LyricsSchema, MusicStyleSchema, ReaderSchema, RepairSchema, VersesSchema,
  type Brief, type Chorus, type ChorusSet, type Critique, type DraftLine, type Line, type Lyrics, type MusicStyle,
  type Scene, type Section,
} from "./types";

const toLine = (l: DraftLine): Line => ({
  telugu: l.telugu.trim(),
  roman: l.roman.trim(),
  syllables: countSyllables(l.telugu),
  meaning: `(${l.singer}) ${l.meaning}`,
});

/**
 * Shows ONLY the Telugu to a fresh reader and asks what it says. The writer's own
 * translations are never shown: they describe what was intended, not what was written,
 * which is how nonsense lines used to pass review with 9/10.
 */
export async function readBack(lines: string[]) {
  return generateJSON({
    models: WRITER_MODELS,
    only: true, // the light fallback models wave nonsense through, which is worse than no check
    system:
      "You are a native Telugu speaker from Vijayawada and a strict proofreader. You read exactly what is written and never guess what the writer meant.",
    temperature: 0.1,
    schema: ReaderSchema,
    prompt: `Someone hands you these numbered song lines with no explanation.

${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}

For every line give a literal English translation of only what is written. Set ok=false if a native speaker
would frown at it: a word that doesn't exist, broken grammar, words side by side that make no sentence even with
the next line, or a thing that has nothing to do with the rest. Repeated hook lines, playful or slangy talk, short
exclamations and dropped pronouns are normal in songs: those are ok=true. Say the problem in a few words, or "".
In what_the_song_says, tell in one or two sentences what is going on, only from these lines.`,
  });
}

// ---------------------------------------------------------------- 1. scene + choruses

export async function writeChoruses(
  brief: Brief,
  inspiration: string,
  avoid: string[],
  onStep: (step: string) => void,
): Promise<ChorusSet> {
  onStep("choruses");
  const set = await generateJSON({
    models: WRITER_MODELS,
    system: LYRICIST,
    schema: ChorusSetSchema,
    temperature: 1,
    prompt: `${lyricBrief(brief)}
${inspiration}

First find the scene. The request may be general ("a party anthem"), so pick one small, specific moment inside it:
who sings, to whom, what just happened, what they want right now. Tell it in 3-4 plain sentences, in English
(story_english) and in the Telugu you would use telling a friend (story_telugu).

Then write 5 choruses for that scene, each built on a DIFFERENT tiny idea or thing the singer might say.
Each has 4 short lines (6-13 syllables), and the hook line or phrase returns at least twice inside it.
Someone hearing it once should be able to sing it back.
${avoid.length ? `The user already rejected these, so go somewhere different:\n${avoid.join("\n")}` : ""}
For each line: singer (M, F or Both), Telugu, an easy romanization, and what the line literally means.`,
  });

  onStep("reading");
  let checked = true;
  const flat = set.choruses.flatMap((c, ci) => c.lines.map((l) => ({ ci, text: l.telugu })));
  const bad = new Set<number>();
  set.choruses.forEach((c, ci) => {
    const t = c.lines.map((l) => l.telugu);
    if (t.length < 3 || !hasRepeat(t) || t.some(copiesExample)) bad.add(ci);
  });
  try {
    const report = await readBack(flat.map((f) => f.text));
    for (const r of report.lines) if (!r.ok && flat[r.n - 1]) bad.add(flat[r.n - 1].ci);
  } catch (e) {
    checked = false;
    console.warn("[song] chorus check skipped:", e instanceof Error ? e.message : e);
  }
  const good = set.choruses.filter((_, i) => !bad.has(i));
  if (checked) console.log(`[song] choruses: ${good.length} of ${set.choruses.length} passed the reader`);
  // Always leave a choice, best first.
  const rest = set.choruses.filter((_, i) => bad.has(i));
  return { scene: set.scene, choruses: [...good, ...rest].slice(0, Math.max(3, good.length)) };
}

/** Adds romanization and meaning to a chorus the user typed or edited. Never changes the words. */
export async function annotateChorus(lines: string[]): Promise<DraftLine[]> {
  const out = await generateJSON({
    system: "You romanize and translate Telugu song lines. You never change the Telugu.",
    schema: DraftLinesSchema,
    temperature: 0.1,
    prompt: `Return exactly ${lines.length} lines, in order, each with the Telugu unchanged, an easy romanization, a literal English meaning, and singer "Both".\n${lines.join("\n")}`,
  });
  return lines.map((telugu, i) => ({
    singer: "Both", telugu, roman: out.lines[i]?.roman ?? telugu, meaning: out.lines[i]?.meaning ?? "",
  }));
}

// ---------------------------------------------------------------- 2. the whole song

export type SongResult = { lyrics: Lyrics; critique: Critique; musicStyle: MusicStyle };

type Ref = { id: string; index: number };

export async function writeSong(
  brief: Brief,
  scene: Scene,
  chorus: Chorus,
  onStep: (step: string) => void,
): Promise<SongResult> {
  const story = `The scene: ${scene.story_english}
In Telugu: ${scene.story_telugu}

The chorus is fixed:
${chorus.lines.map((l) => l.telugu).join("\n")}`;

  onStep("verses");
  const v = await generateJSON({
    models: WRITER_MODELS,
    system: LYRICIST,
    schema: VersesSchema,
    temperature: 0.9,
    prompt: `${lyricBrief(brief)}

${story}

Write the rest of the song around this chorus.
- verse1 (4 lines): how this moment came about. Show what they did, step by step.
- lead_in (2 lines): the feeling rises and runs straight into the chorus. It is sung before both later choruses, so it must fit after either verse.
- verse2 (4 lines): the NEXT thing that happens, with a small twist. Same tune as verse1, so line 1 has about as many syllables as line 1 of verse1, and so on.
- ending (1-2 lines): the last word, using the hook.
Keep who is speaking to whom the same all the way${brief.singers === "duet" ? "; when they trade lines, each line answers the one before" : ""}.
Lines are 7-14 syllables. Don't repeat chorus lines inside the verses. Title: 1-3 words from the hook.
For each line: singer (M, F or Both), Telugu, an easy romanization, and what the line literally means.`,
  });

  const section = (id: string, type: Section["type"], label: string, lines: DraftLine[]): Section => ({
    id, type, label, lines: lines.filter((l) => l.telugu.trim()).map(toLine),
  });
  let lyrics: Lyrics = {
    title: v.title,
    title_roman: v.title_roman,
    sections: [
      section("P", "pallavi", "Pallavi (chorus)", chorus.lines),
      section("C1", "charanam", "Charanam 1", v.verse1),
      section("A", "anupallavi", "Lead-in", v.lead_in),
      section("C2", "charanam", "Charanam 2", v.verse2),
      section("O", "outro", "Ending", v.ending),
    ].filter((s) => s.lines.length),
    arrangement: ARRANGEMENT,
  };
  lyrics.arrangement = ARRANGEMENT.filter((id) => lyrics.sections.some((s) => s.id === id));

  // Read it back cold, rewrite the lines that fail, read again.
  onStep("reading");
  let fixedCount = 0;
  let summary = "";
  let checked = false;
  let open: { line: string; problem: string }[] = [];
  for (let round = 0; round < 2; round++) {
    const refs: Ref[] = [];
    const text: string[] = [];
    for (const id of ["P", "C1", "A", "C2", "O"]) {
      lyrics.sections.find((s) => s.id === id)?.lines.forEach((l, index) => {
        refs.push({ id, index });
        text.push(l.telugu);
      });
    }
    let report;
    try {
      report = await readBack(text);
    } catch (e) {
      console.warn("[song] reader skipped:", e instanceof Error ? e.message : e);
      break;
    }
    checked = true;
    summary = report.what_the_song_says;
    const problems = new Map<number, string>();
    for (const r of report.lines) if (!r.ok && refs[r.n - 1]) problems.set(r.n - 1, r.problem || "doesn't make sense");
    const c1 = lyrics.sections.find((s) => s.id === "C1");
    const c2 = lyrics.sections.find((s) => s.id === "C2");
    if (c1 && c2) {
      for (const t of tuneProblems(c1, c2)) {
        const at = refs.findIndex((r) => r.id === t.id && r.index === t.index);
        if (!problems.has(at)) problems.set(at, t.problem);
      }
    }
    text.forEach((t, i) => copiesExample(t) && problems.set(i, "copied from an example; write a new line"));
    open = [...problems].map(([i, problem]) => ({ line: text[i], problem }));
    console.log(`[song] reader round ${round + 1}: ${problems.size} line(s) to fix`);
    // The chorus is the user's choice, so it is reported but never rewritten.
    const fixable = [...problems].filter(([i]) => refs[i].id !== "P");
    if (!fixable.length || round === 1) break;

    onStep("fixing");
    const { fixes } = await generateJSON({
      models: WRITER_MODELS,
      system: LYRICIST,
      schema: RepairSchema,
      temperature: 0.7,
      prompt: `${story}

The song so far:
${text.map((t, i) => `${i + 1}. [${refs[i].id}] ${t}`).join("\n")}

A native reader stopped at these lines. Rewrite only them, as plain correct Telugu that continues from the line before
and leads to the line after, with a similar number of syllables:
${fixable.map(([i, p]) => `${i + 1}. ${p}`).join("\n")}

Language: ${LANGUAGE_RULE[brief.mix]}`,
    });
    const allowed = new Set(fixable.map(([i]) => i));
    const next = structuredClone(lyrics);
    for (const f of fixes) {
      const i = f.n - 1;
      if (!allowed.has(i) || !f.telugu.trim()) continue;
      next.sections.find((s) => s.id === refs[i].id)!.lines[refs[i].index] = toLine(f);
      fixedCount++;
    }
    lyrics = next;
    onStep("reading");
  }

  onStep("music");
  const musicStyle = await designMusic(brief, scene);
  return {
    lyrics: withSyllables(lyrics),
    critique: { checked, reader_summary: summary, open_problems: open, fixed_count: fixedCount },
    musicStyle,
  };
}

async function designMusic(brief: Brief, scene: Scene): Promise<MusicStyle> {
  return generateJSON({
    system: "You are a Telugu film music director briefing a band. Concrete and brief. Never name real artists, songs or films.",
    schema: MusicStyleSchema,
    temperature: 0.7,
    prompt: `Scene: ${scene.story_english}
Mood: ${brief.mood || "fits the scene"}. User's notes: ${brief.notes || "none"}
Usual sound for this: ${SITUATION_SOUND[brief.situation]}; ${ERA_SOUND[brief.era]}

Design the music: genre, tempo_bpm, 4-6 instruments, vocal (gender and tone), mood, and a description of 3 short
sentences: the instrumental riff that opens the song, how the chorus melody moves (short singable phrases, long held
last note), and how the verses differ from the chorus.`,
  });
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
  story?: string;
  lyrics: Lyrics;
  sectionId: string;
  instruction?: string;
}): Promise<Section> {
  const target = opts.lyrics.sections.find((s) => s.id === opts.sectionId);
  if (!target) throw new Error("Section not found");
  const { lines } = await generateJSON({
    models: WRITER_MODELS,
    system: LYRICIST,
    schema: DraftLinesSchema,
    temperature: 1,
    prompt: `${lyricBrief(opts.brief)}
${opts.story ? `The scene: ${opts.story}` : ""}

The song:
${opts.lyrics.sections.map((s) => `[${s.id} ${s.label}]\n${s.lines.map((l) => l.telugu).join("\n")}`).join("\n\n")}

Rewrite only [${target.id} ${target.label}], in ${target.lines.length} lines of about ${target.lines.map((l) => countSyllables(l.telugu)).join(", ")} syllables.
It must continue what comes before it and lead into what comes after.
${target.type === "pallavi" ? "This is the chorus: one tiny idea, and the hook line returns inside it." : ""}
${opts.instruction ? `The user wants: ${opts.instruction}` : "Find a clearer, more memorable way to say it."}
For each line: singer (M, F or Both), Telugu, an easy romanization, and what the line literally means.`,
  });
  return { ...target, lines: lines.map(toLine) };
}
