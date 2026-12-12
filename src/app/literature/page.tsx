"use client";

import { useEffect, useState } from "react";
import type { LiteratureHit } from "@/lib/types";

export default function LiteraturePage() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<LiteratureHit[]>([]);
  const [loading, setLoading] = useState(false);

  async function search(query: string) {
    setLoading(true);
    const res = await fetch(`/api/literature/search?q=${encodeURIComponent(query)}`);
    const j = await res.json().catch(() => ({ results: [] }));
    setResults(j.results ?? []);
    setLoading(false);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/literature/search?q=")
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled) setResults(j.results ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-maroon">Telugu literature library</h1>
        <p className="text-sm text-ink/70">
          Public-domain classics the lyricist draws imagery from. Search by meaning — e.g. &ldquo;rain and longing&rdquo;, &ldquo;devotion to Venkateswara&rdquo;.
        </p>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search(q);
        }}
      >
        <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by theme or feeling…" />
        <button className="btn-primary">{loading ? "…" : "Search"}</button>
      </form>
      {!loading && results.length === 0 && (
        <p className="card text-sm text-ink/70">
          No passages yet. Run <code>npm run seed:literature</code> to load the starter set (see README).
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {results.map((r) => (
          <li key={r.id} className="card">
            <p className="text-xs font-bold uppercase tracking-wide text-saffron">
              {r.author}{r.work ? ` · ${r.work}` : ""}
            </p>
            <p className="mt-2 whitespace-pre-line font-telugu leading-relaxed">{r.text}</p>
            {r.notes && <p className="mt-2 text-sm text-ink/60">{r.notes}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
