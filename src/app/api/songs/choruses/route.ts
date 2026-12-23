import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { BriefSchema } from "@/lib/types";
import { writeChoruses } from "@/lib/pipeline";
import { findInspiration, formatInspiration } from "@/lib/literature";
import { formatTrends, getTrends } from "@/lib/trends";
import { ndjson } from "@/lib/ndjson";

export const maxDuration = 300;

const Body = z.object({ brief: BriefSchema, avoid: z.array(z.string().max(200)).max(30).optional().default([]) });

/** Step 1: find the scene and offer several choruses. Nothing is saved yet. */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Please check the form: a text is too long or missing." }, { status: 400 });
  const { brief, avoid } = parsed.data;

  return ndjson(async (send) => {
    const parts: string[] = [];
    if (brief.useTrends) {
      send({ type: "step", step: "trends" });
      parts.push(formatTrends(await getTrends(auth.supabase)));
    }
    if (brief.useLiterature) {
      send({ type: "step", step: "literature" });
      parts.push(formatInspiration(await findInspiration(auth.supabase, `${brief.theme} ${brief.mood}`)));
    }
    const set = await writeChoruses(brief, parts.filter(Boolean).join("\n\n"), avoid, (step) => {
      console.log(`[song] step: ${step}`);
      send({ type: "step", step });
    });
    send({ type: "done", ...set });
  });
}
