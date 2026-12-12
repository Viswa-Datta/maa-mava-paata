import { requireUser } from "@/lib/supabase/server";
import { findInspiration } from "@/lib/literature";

export async function GET(req: Request) {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q")?.trim();
  if (!q) {
    const { data } = await auth.supabase
      .from("literature")
      .select("id,author,work,title,text,notes")
      .order("author")
      .limit(50);
    return Response.json({ results: data ?? [] });
  }
  const results = await findInspiration(auth.supabase, q, 8);
  return Response.json({ results });
}
