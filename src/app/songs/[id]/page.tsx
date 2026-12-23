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
            <p className="mt-2 text-ink/70">{song.concept.story_spine}</p>
            {song.concept.section_plan?.length ? (
              <ol className="mt-3 space-y-1.5">
                {song.concept.section_plan.map((p, i) => (
                  <li key={i} className="text-ink/70">
                    <b className="text-maroon">{p.section_id}</b> — {p.what_happens}
                    <span className="text-ink/45"> ({p.emotion})</span>
                  </li>
                ))}
              </ol>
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
        {(song.concept?.modern_details?.length || song.concept?.trends_used?.length) ? (
          <div className="card text-sm">
            <h2 className="font-semibold text-maroon">Feels like now</h2>
            {song.concept?.modern_details?.length ? (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-ink/70">
                {song.concept.modern_details.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            ) : null}
            {song.concept?.trends_used?.length ? (
              <p className="mt-2 text-ink/60">This week&apos;s trends used: {song.concept.trends_used.join(", ")}</p>
            ) : null}
          </div>
        ) : null}
        {song.critique && (
          <div className="card text-sm">
            <h2 className="font-semibold text-maroon">Music director&apos;s review (before polish)</h2>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
              {Object.entries(song.critique.scores).map(([k, v]) => (
                <li key={k} className="flex justify-between">
                  <span className="text-ink/70">{k.replace(/_/g, " ")}</span>
                  <b>{v}/10</b>
                </li>
              ))}
            </ul>
            {song.critique.sounds_like_existing_song && (
              <p className="mt-2 rounded bg-amber-50 p-2 text-amber-800">
                Similarity flagged and rewritten: {song.critique.similarity_note}
              </p>
            )}
            <p className="mt-2 text-ink/60">{song.critique.overall_note}</p>
          </div>
        )}
        {song.hook_options && (
          <div className="card text-sm">
            <h2 className="font-semibold text-maroon">Hook options considered</h2>
            <ul className="mt-2 space-y-2">
              {song.hook_options.map((h, i) => (
                <li key={i}>
                  <p className="font-telugu font-semibold">{h.telugu}</p>
                  <p className="text-xs text-ink/60">{h.roman} — {h.why}</p>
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
