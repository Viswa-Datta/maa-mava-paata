import { requireUser } from "@/lib/supabase/server";
import { BriefSchema } from "@/lib/types";
import { runPipeline } from "@/lib/pipeline";
import { findInspiration, formatInspiration } from "@/lib/literature";
import { formatTrends, getTrends } from "@/lib/trends";
import { modernPalette } from "@/lib/modernLife";

export const maxDuration = 300;

/**
 * Creates a song. Streams newline-delimited JSON progress events:
 * {type:"step", step} ... then {type:"done", id} or {type:"error", message}.
 */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const { supabase, user } = auth;

  const parsed = BriefSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: "Invalid brief", details: parsed.error.issues }, { status: 400 });
  }
  const brief = parsed.data;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        const parts: string[] = [modernPalette(brief)];
        if (brief.useTrends && brief.lyricVibe !== "timeless") {
          send({ type: "step", step: "trends" });
          const trends = await getTrends(supabase);
          parts.push(formatTrends(trends));
          send({ type: "trends", count: trends.length });
        }
        if (brief.useLiterature) {
          send({ type: "step", step: "literature" });
          const hits = await findInspiration(supabase, `${brief.theme} ${brief.mood}`);
          parts.push(formatInspiration(hits));
          send({ type: "literature", hits: hits.map((h) => ({ author: h.author, title: h.title })) });
        }
        const inspiration = parts.filter(Boolean).join("\n\n");

        const t0 = Date.now();
        const result = await runPipeline(brief, inspiration, (step, data) => {
          console.log(`[song] step: ${step} (+${Math.round((Date.now() - t0) / 1000)}s)`);
          if (step === "draft" && data && typeof data === "object" && "hooks" in data) {
            send({ type: "step", step, hooks: (data as { hooks: unknown }).hooks });
          } else send({ type: "step", step });
        });

        const { data: row, error } = await supabase
          .from("songs")
          .insert({
            user_id: user.id,
            title: result.lyrics.title || result.concept.working_title,
            brief,
            concept: result.concept,
            hook_options: result.hooks,
            lyrics: result.lyrics,
            critique: result.critique,
            music_style: result.musicStyle,
          })
          .select("id")
          .single();
        if (error) throw error;
        send({ type: "done", id: row.id });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : String(e) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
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
