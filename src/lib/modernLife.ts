export const LYRIC_VIBES = {
  genz: "Gen-Z (how young people talk today)",
  millennial: "Millennial (today, a little older)",
  timeless: "Timeless (no modern objects)",
} as const;
export type LyricVibe = keyof typeof LYRIC_VIBES;
