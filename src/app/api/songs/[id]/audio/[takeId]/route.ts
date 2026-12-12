import { requireUser } from "@/lib/supabase/server";
import { falClient, isMusicModel } from "@/lib/music";
import type { TakeRow } from "@/lib/types";

export const maxDuration = 60;

/** Polls a take. When fal.ai finishes, copies the audio into Supabase Storage. */
export async function GET(_req: Request, ctx: RouteContext<"/api/songs/[id]/audio/[takeId]">) {
  const { id, takeId } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { supabase, user } = auth;

  const { data: take, error } = await supabase
    .from("song_takes")
    .select("*")
    .eq("id", takeId)
    .eq("song_id", id)
    .single<TakeRow>();
  if (error || !take) return Response.json({ error: "Not found" }, { status: 404 });

  const signed = async (path: string) =>
    (await supabase.storage.from("songs").createSignedUrl(path, 60 * 60)).data?.signedUrl ?? null;

  if (take.status === "done" && take.audio_path) {
    return Response.json({ take: { ...take, url: await signed(take.audio_path) } });
  }
  if (take.status === "failed" || !take.fal_request_id || !isMusicModel(take.model)) {
    return Response.json({ take: { ...take, url: null } });
  }

  try {
    const fal = falClient();
    const status = await fal.queue.status(take.model, { requestId: take.fal_request_id });
    if (status.status !== "COMPLETED") {
      return Response.json({ take: { ...take, url: null, queueStatus: status.status } });
    }
    const result = await fal.queue.result(take.model, { requestId: take.fal_request_id });
    const audioUrl = (result.data as { audio?: { url?: string } })?.audio?.url;
    if (!audioUrl) throw new Error("fal.ai returned no audio");

    const audio = await fetch(audioUrl);
    if (!audio.ok) throw new Error(`Could not download audio (${audio.status})`);
    const bytes = new Uint8Array(await audio.arrayBuffer());
    const path = `${user.id}/${take.id}.mp3`;
    const { error: upErr } = await supabase.storage
      .from("songs")
      .upload(path, bytes, { contentType: "audio/mpeg", upsert: true });
    if (upErr) throw upErr;

    const { data: updated } = await supabase
      .from("song_takes")
      .update({ status: "done", audio_path: path })
      .eq("id", take.id)
      .select("*")
      .single();
    return Response.json({ take: { ...updated, url: await signed(path) } });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await supabase.from("song_takes").update({ status: "failed", error: message }).eq("id", take.id);
    return Response.json({ take: { ...take, status: "failed", error: message, url: null } });
  }
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/songs/[id]/audio/[takeId]">) {
  const { takeId } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { data: take } = await auth.supabase.from("song_takes").select("audio_path").eq("id", takeId).single();
  if (take?.audio_path) await auth.supabase.storage.from("songs").remove([take.audio_path]);
  await auth.supabase.from("song_takes").delete().eq("id", takeId);
  return Response.json({ ok: true });
}
