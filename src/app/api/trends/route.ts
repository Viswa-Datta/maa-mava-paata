import { requireUser } from "@/lib/supabase/server";
import { getTrends } from "@/lib/trends";

export const maxDuration = 60;

/** This week's trend radar (cached ~12h). */
export async function GET() {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const trends = await getTrends(auth.supabase);
  return Response.json({ trends });
}
