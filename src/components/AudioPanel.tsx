"use client";

import { useEffect, useRef, useState } from "react";

type Take = {
  id: string;
  model: string;
  script: "telugu" | "roman";
  status: "queued" | "processing" | "done" | "failed";
  error: string | null;
  url: string | null;
  created_at: string;
};
type ModelOpt = { id: string; label: string; note: string };

export default function AudioPanel({ songId, models }: { songId: string; models: ModelOpt[] }) {
  const [takes, setTakes] = useState<Take[]>([]);
  const [model, setModel] = useState(models[0]?.id ?? "");
  const [script, setScript] = useState<"telugu" | "roman">("telugu");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const label = (id: string) => models.find((m) => m.id === id)?.label ?? id;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/songs/${songId}/audio`)
      .then((r) => (r.ok ? r.json() : { takes: [] }))
      .then((j) => {
        if (!cancelled) setTakes(j.takes);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [songId]);

  // Poll any unfinished takes every 5 seconds.
  useEffect(() => {
    const pending = takes.filter((t) => t.status === "queued" || t.status === "processing");
    if (timer.current) clearInterval(timer.current);
    if (!pending.length) return;
    timer.current = setInterval(async () => {
      const updates = await Promise.all(
        pending.map(async (t) => {
          const r = await fetch(`/api/songs/${songId}/audio/${t.id}`);
          return r.ok ? ((await r.json()).take as Take) : t;
        }),
      );
      setTakes((all) => all.map((t) => updates.find((u) => u.id === t.id) ?? t));
    }, 5000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [takes, songId]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/songs/${songId}/audio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, script }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not start audio");
      setTakes((t) => [{ ...j.take, url: null }, ...t]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    await fetch(`/api/songs/${songId}/audio/${id}`, { method: "DELETE" });
    setTakes((t) => t.filter((x) => x.id !== id));
  }

  return (
    <div className="card">
      <h2 className="font-semibold text-maroon">Hear it sung</h2>
      <div className="mt-3 space-y-3">
        <div>
          <label className="label">Music model</label>
          <select className="field" value={model} onChange={(e) => setModel(e.target.value)}>
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink/60">{models.find((m) => m.id === model)?.note}</p>
        </div>
        <div>
          <label className="label">Send lyrics as</label>
          <div className="flex gap-2">
            <button onClick={() => setScript("telugu")} className={script === "telugu" ? "btn-primary" : "btn-ghost"}>తెలుగు script</button>
            <button onClick={() => setScript("roman")} className={script === "roman" ? "btn-primary" : "btn-ghost"}>Romanized</button>
          </div>
          <p className="mt-1 text-xs text-ink/60">
            Try both — some models pronounce Telugu better from one or the other. For songs with English or Hindi
            words, use Telugu script: it keeps English words in English letters so they&apos;re sung in English.
          </p>
        </div>
        <button onClick={generate} disabled={busy} className="btn-accent w-full">
          {busy ? "Starting…" : "Generate audio (paid)"}
        </button>
        {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      </div>

      {takes.length > 0 && (
        <ul className="mt-5 space-y-3 border-t border-maroon/10 pt-4">
          {takes.map((t, i) => (
            <li key={t.id} className="rounded-xl bg-cream p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Take {takes.length - i} · {label(t.model)} · {t.script}</span>
                <button onClick={() => remove(t.id)} className="text-ink/40 hover:text-red-700">remove</button>
              </div>
              {t.status === "done" && t.url ? (
                <audio controls src={t.url} className="mt-2 w-full" />
              ) : t.status === "failed" ? (
                <p className="mt-1 text-xs text-red-700">Failed: {t.error}</p>
              ) : (
                <p className="mt-1 animate-pulse text-xs text-maroon">Composing… usually 1–3 minutes</p>
              )}
              {t.status === "done" && t.url && (
                <a href={t.url} download className="mt-1 inline-block text-xs font-semibold text-saffron">Download MP3</a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
