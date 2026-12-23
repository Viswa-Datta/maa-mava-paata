import { requireUser } from "@/lib/supabase/server";
import { fixScripts } from "@/lib/pipeline";
import type { SongRow } from "@/lib/types";

export const maxDuration = 120;

/** Rewrites English/Hindi words that ended up in Telugu script into their own scripts. */
export async function POST(_req: Request, ctx: RouteContext<"/api/songs/[id]/fix-scripts">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { data: song, error } = await auth.supabase.from("songs").select("*").eq("id", id).single<SongRow>();
  if (error || !song) return Response.json({ error: "Not found" }, { status: 404 });
  try {
    const lyrics = await fixScripts(song.lyrics);
    const { data: updated, error: upErr } = await auth.supabase
      .from("songs")
      .update({ lyrics, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    if (upErr) throw upErr;
    return Response.json({ song: updated });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
