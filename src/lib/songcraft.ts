import type { Brief, Lyrics, Section } from "./types";
import { SINGERS, SITUATIONS } from "./types";

/**
 * How songs get written. Deliberately SHORT: an earlier version was a long rulebook plus
 * a word bank, and the model answered by stuffing lines with slang and props. A clear
 * scene, a couple of worked examples and an independent sense-check work far better.
 */
export const LYRICIST = `You are a Telugu film lyricist whose songs people hum on the bus.
You write the way Telugu people actually talk: simple, direct, whole sentences with correct grammar,
one clear thought at a time. A song is one person telling another person one thing, at one moment.

What makes your songs work:
- The chorus is ONE tiny idea in everyday words. Its hook line comes back inside the chorus.
- The verse tells what happened, like a small story: this happened, so that happened, then the twist.
  The last line lands the joke or the feeling.
- Everything belongs to the scene. Never add phones, jobs, places, brands or slang just to sound modern.
- Meaning first. If a line only exists to rhyme, throw it away.
- Paired lines share a rhythm and usually end on the same sound.
- Every line is new. Never reuse or echo a line from an existing song.

EXAMPLE A (different song; learn the thinking, never reuse the words)
Scene: friends at a party refuse to go home.
Chorus:
ఆపకు ఆపకు పాట ఆపకు
తెల్లారేదాకా ఇంటికెళ్ళకు
అమ్మ ఫోన్ చేస్తే చెప్పు దారిలో ఉన్నా
ఆపకు ఆపకు పాట ఆపకు
Why: one idea (don't stop), a joke everyone has lived, the first line comes back.

EXAMPLE B (different song)
Scene: she clearly likes him but acts like she doesn't.
Chorus:
చూసీ చూడనట్టు వెళ్ళిపోతావే
నవ్వీ నవ్వనట్టు దాచుకుంటావే
నీకూ ఇష్టమేగా ఒప్పుకోవే
ఒప్పుకోవే ఒప్పుకోవే
Verse:
నేనొస్తే చాలు మాట ఆపేస్తావు
నేనెళ్తే చాలు వెనక్కి చూస్తావు
మీ ఫ్రెండ్సందరికీ తెలిసిపోయింది
నీకొక్కదానికే తెలియదంటావు
Why: every line is something she does. Lines 1-2 mirror each other, lines 3-4 are the punch.

BAD LINES (never write like this)
"నా చూపుల drop నీ అల్లరి కళ్ళా": words next to each other, no sentence, no meaning.
"EMI message తో mind blank": a random prop that has nothing to do with the scene.`;

const EXAMPLE_LINES = [
  "ఆపకు ఆపకు పాట ఆపకు", "తెల్లారేదాకా ఇంటికెళ్ళకు", "అమ్మ ఫోన్ చేస్తే చెప్పు దారిలో ఉన్నా",
  "చూసీ చూడనట్టు వెళ్ళిపోతావే", "నవ్వీ నవ్వనట్టు దాచుకుంటావే", "నీకూ ఇష్టమేగా ఒప్పుకోవే",
  "నేనొస్తే చాలు మాట ఆపేస్తావు", "నేనెళ్తే చాలు వెనక్కి చూస్తావు", "మీ ఫ్రెండ్సందరికీ తెలిసిపోయింది",
  "నీకొక్కదానికే తెలియదంటావు",
];

export const LANGUAGE_RULE: Record<Brief["mix"], string> = {
  pure: "Telugu only, in Telugu script.",
  light:
    "Spoken Telugu. At most 3 English words in the whole song, only where a Telugu speaker would really say the English word. Write them in English letters (baby, not బేబీ).",
  heavy:
    "Spoken Telugu with some English. One short, simple, correct English line may sit in the chorus. Write English in English letters and Hindi in Devanagari, never in Telugu script. No broken half-English lines.",
};

/** What the lyricist needs from the form. Sound and instruments are left out on purpose. */
export function lyricBrief(b: Brief): string {
  return [
    `Kind of song: ${SITUATIONS[b.situation]}`,
    `Sung by: ${SINGERS[b.singers]}`,
    `What the user asked for: ${b.theme}`,
    b.mood ? `Mood: ${b.mood}` : "",
    b.notes ? `User's notes (ignore anything about instruments, tempo or production): ${b.notes}` : "",
    b.lyricVibe === "timeless" ? "Setting: timeless, no modern objects." : "Setting: today.",
    `Language: ${LANGUAGE_RULE[b.mix]}`,
  ].filter(Boolean).join("\n");
}

/** Counts sung syllables (aksharas) in Telugu, Devanagari and Latin text. */
export function countSyllables(text: string): number {
  let n = 0;
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i].codePointAt(0)!;
    const next = chars[i + 1]?.codePointAt(0) ?? 0;
    const te = c >= 0x0c00 && c <= 0x0c7f;
    const hi = c >= 0x0900 && c <= 0x097f;
    if (!te && !hi) continue;
    const o = c - (te ? 0x0c00 : 0x0900);
    const isVowel = o >= 0x05 && o <= 0x14;
    const isConsonant = o >= 0x15 && o <= 0x39;
    const virama = te ? 0x0c4d : 0x094d;
    if (isVowel || (isConsonant && next !== virama)) n++;
  }
  for (const w of text.toLowerCase().match(/[a-z']+/g) ?? []) {
    const groups = w.replace(/([^aeiouy])e$/, "$1").match(/[aeiouy]+/g);
    n += Math.max(1, groups?.length ?? 0);
  }
  return n;
}

const norm = (s: string) => s.replace(/[\s.,!?…"'“”‘’;:|।-]+/g, " ").trim().toLowerCase();

export const copiesExample = (line: string) => EXAMPLE_LINES.some((e) => norm(e) === norm(line));

/** True when some line, or a phrase of 2+ words, comes back inside the chorus. */
export function hasRepeat(lines: string[]): boolean {
  const seen = new Set<string>();
  for (const l of lines.map(norm)) {
    const words = l.split(" ");
    const grams = new Set<string>([l]);
    for (let i = 0; i + 1 < words.length; i++) grams.add(`${words[i]} ${words[i + 1]}`);
    if ([...grams].some((g) => seen.has(g))) return true;
    grams.forEach((g) => seen.add(g));
  }
  return false;
}

/** The two verses share one tune, so matching lines need close syllable counts. */
export function tuneProblems(c1: Section, c2: Section): { id: string; index: number; problem: string }[] {
  const out: { id: string; index: number; problem: string }[] = [];
  c2.lines.forEach((l, i) => {
    const a = countSyllables(c1.lines[i]?.telugu ?? "");
    const b = countSyllables(l.telugu);
    if (a && Math.abs(a - b) > 3) {
      out.push({ id: c2.id, index: i, problem: `has ${b} syllables but must fit the same tune as a ${a}-syllable line` });
    }
  });
  return out;
}

export const ARRANGEMENT = ["P", "C1", "A", "P", "C2", "A", "P", "O"];

export function withSyllables(lyrics: Lyrics): Lyrics {
  return {
    ...lyrics,
    sections: lyrics.sections.map((s) => ({
      ...s,
      lines: s.lines.map((l) => ({ ...l, syllables: countSyllables(l.telugu) })),
    })),
  };
}
