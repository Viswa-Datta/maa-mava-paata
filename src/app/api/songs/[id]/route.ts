import { requireUser } from "@/lib/supabase/server";
import { LyricsSchema } from "@/lib/types";
import { z } from "zod";

const PatchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  lyrics: LyricsSchema.optional(),
});

export async function GET(_req: Request, ctx: RouteContext<"/api/songs/[id]">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { data, error } = await auth.supabase.from("songs").select("*").eq("id", id).single();
  if (error) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ song: data });
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/songs/[id]">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const parsed = PatchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid update" }, { status: 400 });
  const { data, error } = await auth.supabase
    .from("songs")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ song: data });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/songs/[id]">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { data: takes } = await auth.supabase.from("song_takes").select("audio_path").eq("song_id", id);
  const paths = (takes ?? []).map((t) => t.audio_path).filter(Boolean) as string[];
  if (paths.length) await auth.supabase.storage.from("songs").remove(paths);
  const { error } = await auth.supabase.from("songs").delete().eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
