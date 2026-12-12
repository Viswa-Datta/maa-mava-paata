import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SITUATIONS, type Brief } from "@/lib/types";

async function SongList() {
  const supabase = await createClient();
  const { data: songs } = await supabase
    .from("songs")
    .select("id,title,brief,created_at")
    .order("created_at", { ascending: false });

  return (
    <>
      {!songs?.length ? (
        <div className="card text-center text-ink/70">
          No songs yet. <Link href="/create" className="font-semibold text-saffron">Write your first one →</Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {songs.map((s) => {
            const brief = s.brief as Brief;
            return (
              <li key={s.id}>
                <Link href={`/songs/${s.id}`} className="card block hover:border-saffron">
                  <p className="font-telugu text-lg font-bold text-maroon">{s.title}</p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-saffron">{SITUATIONS[brief.situation]}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-ink/70">{brief.theme}</p>
                  <p className="mt-2 text-xs text-ink/50">{new Date(s.created_at).toLocaleDateString()}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function SongsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-maroon">My songs</h1>
        <Link href="/create" className="btn-primary">New song</Link>
      </div>
      <Suspense fallback={<div className="card animate-pulse text-ink/50">Loading songs…</div>}>
        <SongList />
      </Suspense>
    </div>
  );
}
