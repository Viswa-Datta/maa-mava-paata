import { requireUser } from "@/lib/supabase/server";
import { buildInput, falClient, isMusicModel } from "@/lib/music";
import type { SongRow, TakeRow } from "@/lib/types";
import { z } from "zod";

const Body = z.object({
  model: z.string(),
  script: z.enum(["telugu", "roman"]).default("telugu"),
});

const DAILY_LIMIT = Number(process.env.AUDIO_DAILY_LIMIT || 10);

/** Lists this song's takes, with short-lived signed URLs for finished audio. */
export async function GET(_req: Request, ctx: RouteContext<"/api/songs/[id]/audio">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { data: takes, error } = await auth.supabase
    .from("song_takes")
    .select("*")
    .eq("song_id", id)
    .order("created_at", { ascending: false });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const withUrls = await Promise.all(
    (takes as TakeRow[]).map(async (t) => {
      if (!t.audio_path) return { ...t, url: null };
      const { data } = await auth.supabase.storage.from("songs").createSignedUrl(t.audio_path, 60 * 60);
      return { ...t, url: data?.signedUrl ?? null };
    }),
  );
  return Response.json({ takes: withUrls, dailyLimit: DAILY_LIMIT });
}

/** Starts a new audio take on fal.ai (queued; the client polls the take). */
export async function POST(req: Request, ctx: RouteContext<"/api/songs/[id]/audio">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { supabase, user } = auth;

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success || !isMusicModel(parsed.data.model)) {
    return Response.json({ error: "Unknown music model" }, { status: 400 });
  }
  const { model, script } = parsed.data;

  // Spending guard: each take costs real money on fal.ai.
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabase
    .from("song_takes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT) {
    return Response.json(
      { error: `Daily limit of ${DAILY_LIMIT} audio takes reached. Try again tomorrow.` },
      { status: 429 },
    );
  }

  const { data: song, error } = await supabase.from("songs").select("*").eq("id", id).single<SongRow>();
  if (error || !song) return Response.json({ error: "Not found" }, { status: 404 });
  if (!song.music_style) return Response.json({ error: "Song has no music style" }, { status: 400 });

  const { data: take, error: takeErr } = await supabase
    .from("song_takes")
    .insert({ song_id: id, user_id: user.id, model, script, status: "queued" })
    .select("*")
    .single<TakeRow>();
  if (takeErr || !take) return Response.json({ error: takeErr?.message }, { status: 500 });

  try {
    const fal = falClient();
    const input = buildInput(model, song.lyrics, song.music_style, script);
    // Input shapes are validated per model in buildInput; cast for the generic queue API.
    const queued = await fal.queue.submit(model, { input } as never);
    const { data: updated } = await supabase
      .from("song_takes")
      .update({ fal_request_id: queued.request_id, status: "processing" })
      .eq("id", take.id)
      .select("*")
      .single();
    return Response.json({ take: updated });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await supabase.from("song_takes").update({ status: "failed", error: message }).eq("id", take.id);
    return Response.json({ error: message }, { status: 502 });
  }
}
