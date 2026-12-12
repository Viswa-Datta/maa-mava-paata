import type { SupabaseClient } from "@supabase/supabase-js";
import { embed } from "./gemini";
import type { LiteratureHit } from "./types";

/** Finds public-domain passages whose imagery fits the theme. Never throws. */
export async function findInspiration(
  supabase: SupabaseClient,
  query: string,
  count = 3,
): Promise<LiteratureHit[]> {
  try {
    const vector = await embed(query);
    const { data, error } = await supabase.rpc("match_literature", {
      query_embedding: vector,
      match_count: count,
    });
    if (error) return [];
    return (data ?? []) as LiteratureHit[];
  } catch {
    return [];
  }
}

export function formatInspiration(hits: LiteratureHit[]): string {
  if (!hits.length) return "";
  return (
    "Public-domain passages for IMAGERY INSPIRATION ONLY (do not copy or paraphrase lines; borrow at most an idea or image and express it in completely new words):\n" +
    hits
      .map((h, i) => `[${i + 1}] ${h.author}${h.work ? ` — ${h.work}` : ""}: ${h.text}\n    Meaning/themes: ${h.notes ?? ""}`)
      .join("\n")
  );
}
