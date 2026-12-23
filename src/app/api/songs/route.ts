import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { BriefSchema, ChorusSchema, SceneSchema } from "@/lib/types";
import { annotateChorus, writeSong } from "@/lib/pipeline";
import { ndjson } from "@/lib/ndjson";

export const maxDuration = 300;

const Body = z.object({
  brief: BriefSchema,
  scene: SceneSchema,
  chorus: ChorusSchema,
  /** The chorus as the user edited it, one line each. */
  edited: z.array(z.string().min(1).max(200)).min(2).max(8).optional(),
  options: z.array(ChorusSchema).max(10).optional(),
});

/** Step 2: write the song around the chorus the user chose, and save it. */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { supabase, user } = auth;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "The chorus needs 2 to 8 lines." }, { status: 400 });
  const { brief, scene, edited, options } = parsed.data;

  return ndjson(async (send) => {
    let { chorus } = parsed.data;
    if (edited) chorus = { idea: chorus.idea, lines: await annotateChorus(edited) };
    const t0 = Date.now();
    const result = await writeSong(brief, scene, chorus, (step) => {
      console.log(`[song] step: ${step} (+${Math.round((Date.now() - t0) / 1000)}s)`);
      send({ type: "step", step });
    });
    const { data: row, error } = await supabase
      .from("songs")
      .insert({
        user_id: user.id,
        title: result.lyrics.title,
        brief,
        concept: { story_spine: scene.story_english, scene_telugu: scene.story_telugu },
        hook_options: options ?? [chorus],
        lyrics: result.lyrics,
        critique: result.critique,
        music_style: result.musicStyle,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    send({ type: "done", id: row.id });
  });
}

export async function GET() {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { data, error } = await auth.supabase
    .from("songs")
    .select("id,title,brief,created_at")
    .order("created_at", { ascending: false });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ songs: data });
}
