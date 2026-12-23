import { requireUser } from "@/lib/supabase/server";
import { rewriteSection } from "@/lib/pipeline";
import { BriefSchema, type SongRow } from "@/lib/types";
import { z } from "zod";

export const maxDuration = 120;

const Body = z.object({
  sectionId: z.string().min(1),
  instruction: z.string().max(500).optional(),
});

export async function POST(req: Request, ctx: RouteContext<"/api/songs/[id]/regenerate-section">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const { data: song, error } = await auth.supabase.from("songs").select("*").eq("id", id).single<SongRow>();
  if (error || !song) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    const section = await rewriteSection({
      brief: BriefSchema.parse(song.brief), // fills defaults for songs made before new fields
      story: song.concept?.story_spine,
      lyrics: song.lyrics,
      sectionId: parsed.data.sectionId,
      instruction: parsed.data.instruction,
    });
    const lyrics = {
      ...song.lyrics,
      sections: song.lyrics.sections.map((s) => (s.id === section.id ? section : s)),
    };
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
