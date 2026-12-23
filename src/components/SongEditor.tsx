"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Lyrics, Section, SongRow } from "@/lib/types";

type View = "telugu" | "roman" | "both";

export default function SongEditor({ initial }: { initial: SongRow }) {
  const router = useRouter();
  const [song, setSong] = useState(initial);
  const [view, setView] = useState<View>("both");
  const [showMeaning, setShowMeaning] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Section | null>(null);
  const [busySection, setBusySection] = useState<string | null>(null);
  const [instruction, setInstruction] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fixing, setFixing] = useState(false);

  async function fixSpellings() {
    setFixing(true);
    setError(null);
    try {
      const res = await fetch(`/api/songs/${song.id}/fix-scripts`, { method: "POST" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Fix failed");
      setSong(j.song);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setFixing(false);
    }
  }

  const lyrics = song.lyrics;
  const byId = new Map(lyrics.sections.map((s) => [s.id, s]));
  const order = lyrics.arrangement.length ? lyrics.arrangement : lyrics.sections.map((s) => s.id);
  const firstIndex = new Map<string, number>();
  order.forEach((id, i) => {
    if (!firstIndex.has(id)) firstIndex.set(id, i);
  });

  async function saveLyrics(next: Lyrics) {
    const res = await fetch(`/api/songs/${song.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lyrics: next }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || "Save failed");
    setSong(j.song);
  }

  async function regenerate(sectionId: string) {
    setBusySection(sectionId);
    setError(null);
    try {
      const res = await fetch(`/api/songs/${song.id}/regenerate-section`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionId, instruction: instruction[sectionId] || undefined }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Regeneration failed");
      setSong(j.song);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusySection(null);
    }
  }

  function startEdit(s: Section) {
    setEditing(s.id);
    setDraft(structuredClone(s));
  }

  async function commitEdit() {
    if (!draft) return;
    try {
      await saveLyrics({ ...lyrics, sections: lyrics.sections.map((s) => (s.id === draft.id ? draft : s)) });
      setEditing(null);
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function deleteSong() {
    if (!confirm("Delete this song and all its audio takes? This cannot be undone.")) return;
    await fetch(`/api/songs/${song.id}`, { method: "DELETE" });
    router.push("/songs");
    router.refresh();
  }

  function copyLyrics() {
    const text = order
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((s) => `[${s!.label}]\n${s!.lines.map((l) => (view === "roman" ? l.roman : l.telugu)).join("\n")}`)
      .join("\n\n");
    navigator.clipboard.writeText(`${lyrics.title}\n\n${text}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <h1 className="font-telugu text-3xl font-extrabold text-maroon">{lyrics.title}</h1>
        <p className="text-sm text-ink/60">{lyrics.title_roman}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          {(["both", "telugu", "roman"] as View[]).map((v) => (
            <button key={v} onClick={() => setView(v)} className={view === v ? "btn-primary" : "btn-ghost"}>
              {v === "both" ? "Telugu + Roman" : v === "telugu" ? "తెలుగు" : "Roman"}
            </button>
          ))}
          <label className="ml-2 flex items-center gap-1">
            <input type="checkbox" checked={showMeaning} onChange={(e) => setShowMeaning(e.target.checked)} /> Meaning
          </label>
          {song.brief.mix !== "pure" && (
            <button
              onClick={fixSpellings}
              disabled={fixing}
              className="btn-ghost"
              title="Writes English words in English letters and Hindi words in Hindi letters, so the singer pronounces them correctly"
            >
              {fixing ? "Fixing…" : "Fix English/Hindi words"}
            </button>
          )}
          <button onClick={copyLyrics} className="btn-ghost ml-auto">{copied ? "Copied!" : "Copy lyrics"}</button>
          <button onClick={deleteSong} className="btn text-red-700 hover:bg-red-50">Delete</button>
        </div>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      </div>

      {order.map((id, i) => {
        const s = byId.get(id);
        if (!s) return null;
        const isRepeat = firstIndex.get(id) !== i;
        if (isRepeat) {
          return (
            <div key={`${id}-${i}`} className="rounded-xl border border-dashed border-maroon/20 px-5 py-3 text-sm text-maroon/70">
              ↻ {s.label} repeats — <span className="font-telugu">{s.lines[0]?.telugu}</span>…
            </div>
          );
        }
        const isEditing = editing === s.id && draft;
        return (
          <section key={`${id}-${i}`} className="card">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="rounded-full bg-saffron/20 px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-maroon">
                {s.label}
              </span>
              {!isEditing && (
                <button onClick={() => startEdit(s)} className="text-xs font-semibold text-maroon/70 hover:text-maroon">
                  Edit lines
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="space-y-2">
                {draft!.lines.map((l, li) => (
                  <div key={li} className="grid gap-1 sm:grid-cols-2">
                    <input
                      className="field font-telugu"
                      value={l.telugu}
                      onChange={(e) => {
                        const lines = [...draft!.lines];
                        lines[li] = { ...l, telugu: e.target.value };
                        setDraft({ ...draft!, lines });
                      }}
                    />
                    <input
                      className="field"
                      value={l.roman}
                      onChange={(e) => {
                        const lines = [...draft!.lines];
                        lines[li] = { ...l, roman: e.target.value };
                        setDraft({ ...draft!, lines });
                      }}
                    />
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <button onClick={commitEdit} className="btn-primary">Save</button>
                  <button onClick={() => { setEditing(null); setDraft(null); }} className="btn-ghost">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {s.lines.map((l, li) => (
                  <div key={li}>
                    {view !== "roman" && <p className="font-telugu text-lg leading-relaxed">{l.telugu}</p>}
                    {view !== "telugu" && (
                      <p className={view === "both" ? "text-sm text-ink/55" : "text-lg"}>
                        {l.roman}
                        <span className="ml-2 text-xs text-ink/30">{l.syllables}</span>
                      </p>
                    )}
                    {showMeaning && <p className="text-xs italic text-saffron">{l.meaning}</p>}
                  </div>
                ))}
              </div>
            )}

            {!isEditing && (
              <div className="mt-4 flex gap-2 border-t border-maroon/10 pt-3">
                <input
                  className="field"
                  placeholder={`Optional: how to change the ${s.label.toLowerCase()} (e.g. "more playful", "add an English tag")`}
                  value={instruction[s.id] ?? ""}
                  onChange={(e) => setInstruction((x) => ({ ...x, [s.id]: e.target.value }))}
                />
                <button onClick={() => regenerate(s.id)} disabled={busySection !== null} className="btn-accent shrink-0">
                  {busySection === s.id ? "Rewriting…" : "Regenerate"}
                </button>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
