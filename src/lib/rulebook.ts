import type { Brief } from "./types";

/** Musical arrangement hints per situation (instruments, tempo, vocal). */
export const SITUATION_SOUND: Record<Brief["situation"], string> = {
  hero_intro:
    "high-energy Telugu mass anthem, 140-160 BPM, thundering dappu and thappeta drums, synth brass stabs, heavy bass, gang chorus chants, powerful male lead vocal",
  love_duet:
    "romantic Telugu film melody, 80-95 BPM, bamboo flute, lush strings, soft acoustic guitar, light tabla, warm male and female vocals",
  first_love:
    "light breezy Telugu romantic pop, 95-110 BPM, ukulele/acoustic guitar, playful whistles, claps, soft synth pads, youthful vocals",
  breakup:
    "emotional Telugu sad song, 68-80 BPM, piano, cello and violin, sparse percussion, aching solo vocal",
  folk_jatara:
    "Telugu village folk celebration, 120-140 BPM, dappu, dolu, nadaswaram/shehnai, kanjira, clapping, rustic group chorus, raw energetic lead",
  wedding:
    "joyful Telugu wedding song, 100-120 BPM, nadaswaram, mridangam, tavil, bells, festive chorus, celebratory vocals",
  party:
    "Telugu party dance number, 120-130 BPM, EDM drops fused with Telugu folk percussion, punchy synth hooks, catchy chant chorus",
  friendship:
    "uplifting Telugu friendship anthem, 110-125 BPM, electric and acoustic guitars, driving drums, anthemic group chorus",
  devotional:
    "Telugu devotional bhakti song, 70-90 BPM, veena, mridangam, harmonium, tanpura drone, temple bells, serene vocals",
  mother:
    "tender Telugu emotional family song, 70-85 BPM, flute, strings, soft piano, gentle tabla, heartfelt vocal",
  lullaby:
    "soft Telugu lullaby, 60-70 BPM, gentle veena or harp, soft strings, cradle-like rhythm, hushed warm vocal",
};

export const ERA_SOUND: Record<Brief["era"], string> = {
  nineties_melody:
    "1990s Telugu film orchestra feel: live strings, flute, tabla and mridangam, analog synth pads, warm reverb",
  twothousands_mass:
    "2000s Telugu mass sound: looped dappu/dholak, synth brass, techno-folk fusion, punchy reverb-heavy vocals",
  twentytens_modern:
    "2010s Telugu modern pop: EDM synths, trap hi-hats, crisp drums, polished pop vocals, catchy English hook",
  current_panindia:
    "current pan-India Telugu cinema sound: big cinematic percussion, epic choirs, folk instruments fused with trap and orchestral hits",
  pure_folk:
    "raw acoustic Telugu folk: hand drums, dappu, simple melody, field-recording warmth, no electronic sounds",
  classical:
    "Carnatic-touched Telugu film song: veena, violin, mridangam, ghatam, tanpura, classical vocal ornaments (gamakas)",
};
