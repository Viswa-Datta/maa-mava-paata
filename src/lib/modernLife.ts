import type { Brief } from "./types";

/**
 * Modern-life word bank: everyday settings, objects, situations and spoken
 * Telugu/English slang that make a song feel like *now*. Written from scratch
 * (no lyrics from any song). Words are in romanized Telugu or English as people
 * actually say them; the lyricist renders them in Telugu script.
 */
export const MODERN_BANK = {
  places: [
    "Hi-Tech City glass towers at night", "Gachibowli / ORR traffic", "Hyderabad metro window seat",
    "Irani chai at a corner cafe", "Tank Bund breeze", "Necklace Road lights", "Vizag RK beach at dawn",
    "Araku coffee hills", "Godavari ghat in the evening", "village bus stand", "college canteen",
    "hostel terrace", "PG room with a borrowed fan", "airport departure gate", "US apartment snow window",
    "late-night biryani joint", "rooftop birthday party", "office cab pickup at 2am",
  ],
  phone_life: [
    "blue ticks with no reply", "'typing…' that disappears", "last seen at midnight", "muted story",
    "voice note played on repeat", "DP changed without telling", "screenshot sent to the best friend",
    "reel she sent at 1am", "video call that froze on her smile", "5% battery but still talking",
    "notification that wasn't him", "saved draft never sent", "location shared live",
  ],
  work_and_money: [
    "standup meeting at 9", "appraisal season", "onsite dream", "H1B lottery wait", "work from home in shorts",
    "startup idea on a napkin", "first salary for Amma", "EMI reminder", "notice period countdown",
    "laptop bag and a lunch box from home", "night shift with US clients", "AI taking over the job talk",
  ],
  love_now: [
    "situationship", "crush on the office cab", "matching playlists", "ghosting", "slow-replying on purpose",
    "friend-zone", "long distance across time zones", "proposal over a reel", "pretending not to care",
    "anniversary of the first chat", "moving on but still checking the profile",
  ],
  friends_and_family: [
    "mama / bava banter", "gang trip plan that never happens", "group chat chaos", "Amma's 10 missed calls",
    "Nanna's silent pride", "cousin wedding dance practice", "Sankranti return home", "cricket on the terrace",
    "IPL night with the gang", "birthday cake on the face",
  ],
  seasons_and_festivals: [
    "first monsoon rain on the bike", "summer power cut and mango", "Sankranti kites and muggulu",
    "Bathukamma flowers", "Bonalu drums", "Ugadi pachadi six tastes", "Diwali crackers on the street",
    "winter fog on the highway", "New Year countdown on the terrace",
  ],
  spoken_slang: [
    "keka (awesome)", "scene undi / scene ledu", "chill ra", "vibe", "full happy", "thopu (cool)",
    "set aipoyindi (it worked out)", "pakka (for sure)", "light teesko (take it easy)", "mass",
    "single life", "crush", "bro / mama", "ok na?", "enti scene?",
  ],
} as const;

export const LYRIC_VIBES = {
  genz: "Gen-Z today (phones, situationships, reels, AI, side hustles, Gen-Z slang)",
  millennial: "Millennial (IT jobs, onsite/NRI dreams, EMIs, nostalgia for the 2000s)",
  timeless: "Timeless poetic (classic images, no phones or slang)",
} as const;
export type LyricVibe = keyof typeof LYRIC_VIBES;

/** Picks the parts of the bank that suit this brief. */
export function modernPalette(brief: Brief): string {
  if (brief.lyricVibe === "timeless" || brief.situation === "devotional" || brief.situation === "lullaby") {
    return "";
  }
  const pick = (arr: readonly string[], n: number) =>
    [...arr].sort(() => Math.random() - 0.5).slice(0, n).join("; ");

  const love = ["love_duet", "first_love", "breakup"].includes(brief.situation);
  const lines = [
    `Places: ${pick(MODERN_BANK.places, 6)}`,
    `Phone life: ${pick(MODERN_BANK.phone_life, love ? 5 : 3)}`,
    `Work & money: ${pick(MODERN_BANK.work_and_money, brief.lyricVibe === "millennial" ? 5 : 3)}`,
    love ? `Love now: ${pick(MODERN_BANK.love_now, 5)}` : "",
    `Friends & family: ${pick(MODERN_BANK.friends_and_family, 4)}`,
    `Seasons & festivals: ${pick(MODERN_BANK.seasons_and_festivals, 3)}`,
    brief.mix !== "pure" ? `Spoken slang you may use: ${pick(MODERN_BANK.spoken_slang, 6)}` : "",
  ].filter(Boolean);

  return (
    `MODERN-LIFE PALETTE (${LYRIC_VIBES[brief.lyricVibe]}). Pick a few details that fit the story — ` +
    "specific, everyday, visual. Do not list them; live inside them:\n" +
    lines.join("\n")
  );
}
