import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import SongEditor from "@/components/SongEditor";
import AudioPanel from "@/components/AudioPanel";
import { MUSIC_MODELS } from "@/lib/music";
import type { SongRow } from "@/lib/types";

async function SongView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: song } = await supabase.from("songs").select("*").eq("id", id).single<SongRow>();
  if (!song) notFound();

  const models = Object.entries(MUSIC_MODELS).map(([id, m]) => ({ id, label: m.label, note: m.note }));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <SongEditor initial={song} />
      <div className="space-y-6">
        <AudioPanel songId={song.id} models={models} />
        {song.concept?.story_spine && (
          <div className="card text-sm">
            <h2 className="font-semibold text-maroon">The story</h2>
            {song.concept.scene_telugu && <p className="font-telugu mt-2 leading-relaxed">{song.concept.scene_telugu}</p>}
            <p className="mt-2 text-ink/60">{song.concept.story_spine}</p>
          </div>
        )}
        {song.critique?.checked !== undefined && (
          <div className="card text-sm">
            <h2 className="font-semibold text-maroon">What a fresh reader understood</h2>
            {song.critique.checked ? (
              <p className="mt-2 text-ink/70">{song.critique.reader_summary}</p>
            ) : (
              <p className="mt-2 text-ink/70">This song wasn&apos;t checked because Gemini was busy. Read it through before paying for audio.</p>
            )}
            {song.critique.open_problems?.length ? (
              <ul className="mt-3 space-y-2">
                {song.critique.open_problems.map((p, i) => (
                  <li key={i} className="rounded bg-amber-50 p-2 text-amber-900">
                    <span className="font-telugu">{p.line}</span>
                    <span className="block text-xs">{p.problem}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
        {song.music_style && (
          <div className="card text-sm">
            <h2 className="font-semibold text-maroon">Music design</h2>
            <p className="mt-2"><b>{song.music_style.genre}</b> · {Math.round(song.music_style.tempo_bpm)} BPM</p>
            <p className="mt-1 text-ink/70">{song.music_style.instruments.join(", ")}</p>
            <p className="mt-1 text-ink/70">Vocals: {song.music_style.vocal}</p>
            <p className="mt-2 text-ink/60">{song.music_style.description}</p>
          </div>
        )}
        {song.hook_options && song.hook_options.length > 1 && (
          <div className="card text-sm">
            <h2 className="font-semibold text-maroon">Choruses you could have picked</h2>
            <ul className="mt-2 space-y-3">
              {song.hook_options.map((h, i) => (
                <li key={i} className="font-telugu whitespace-pre-line">
                  {"lines" in h ? h.lines.map((l) => l.telugu).join("\n") : h.telugu}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SongPage(props: PageProps<"/songs/[id]">) {
  return (
    <Suspense fallback={<div className="card animate-pulse text-ink/50">Loading song…</div>}>
      <SongView params={props.params} />
    </Suspense>
  );
}
