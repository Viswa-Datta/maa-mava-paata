"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ERAS, MIX_LEVELS, SINGERS, SITUATIONS, type Brief, type Hook } from "@/lib/types";
import { LYRIC_VIBES } from "@/lib/modernLife";
import type { Trend } from "@/lib/trends";

const STEP_ORDER = ["trends", "literature", "concept", "hooks", "draft", "critique", "revise"] as const;
const STEP_TEXT: Record<(typeof STEP_ORDER)[number], string> = {
  trends: "Checking what's happening this week",
  literature: "Looking through classical literature for imagery",
  concept: "Planning the song idea",
  hooks: "Writing 5 hook options",
  draft: "Writing the full lyrics around the best hook",
  critique: "Music-director review: rhyme, meter, originality",
  revise: "Polishing lines + designing the music",
};

const EXAMPLES = [
  "Hero returns to his village for the jatara after 10 years; whole village dances with him",
  "Two techies in Gachibowli falling for each other over late-night office cab rides",
  "Guy waiting on blue ticks from his crush while the whole gang teases him",
  "Telugu girl in the US, first Sankranti away from home, video-calling Amma",
  "Two friends on a Royal Enfield trip from Hyderabad to Araku, talking about dreams",
];

type Opt<T extends string> = Record<T, string>;
function Select<T extends string>(props: { label: string; value: T; options: Opt<T>; onChange: (v: T) => void }) {
  return (
    <div>
      <label className="label">{props.label}</label>
      <select className="field" value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
        {Object.entries(props.options).map(([k, v]) => (
          <option key={k} value={k}>{v as string}</option>
        ))}
      </select>
    </div>
  );
}

export default function CreateForm() {
  const router = useRouter();
  const [brief, setBrief] = useState<Brief>({
    situation: "love_duet",
    era: "nineties_melody",
    mix: "light",
    singers: "duet",
    theme: "",
    mood: "",
    notes: "",
    useLiterature: false,
    useTrends: true,
    lyricVibe: "genz",
  });
  const [trends, setTrends] = useState<Trend[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/trends")
      .then((r) => (r.ok ? r.json() : { trends: [] }))
      .then((j) => {
        if (!cancelled) setTrends(j.trends ?? []);
      })
      .catch(() => {
        if (!cancelled) setTrends([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [stepStart, setStepStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  // Tick once a second while writing, to show how long the current step has taken.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setBrief((b) => ({ ...b, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setError(null);
    setDone([]);
    setHooks([]);
    setCurrent(null);
    try {
      const res = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brief),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let prev: string | null = null;
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buf += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.type === "step") {
            const finished = prev;
            if (finished) setDone((d) => [...d, finished]);
            prev = ev.step;
            setCurrent(ev.step);
            setStepStart(Date.now());
            if (ev.hooks) setHooks(ev.hooks);
          } else if (ev.type === "done") {
            router.push(`/songs/${ev.id}`);
            return;
          } else if (ev.type === "error") {
            throw new Error(ev.message);
          }
        }
      }
      throw new Error("The connection ended before the song was finished.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setRunning(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <form onSubmit={submit} className="card space-y-4">
        <div>
          <label className="label">Theme / story of the song</label>
          <textarea
            className="field min-h-28"
            required
            minLength={3}
            placeholder="What's happening in the scene? Who sings to whom, and why?"
            value={brief.theme}
            onChange={(e) => set("theme", e.target.value)}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                type="button"
                key={ex}
                onClick={() => set("theme", ex)}
                className="rounded-full border border-maroon/15 bg-white px-3 py-1 text-xs text-maroon hover:bg-cream"
              >
                {ex.slice(0, 48)}…
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Situation" value={brief.situation} options={SITUATIONS} onChange={(v) => set("situation", v)} />
          <Select label="Era vibe" value={brief.era} options={ERAS} onChange={(v) => set("era", v)} />
          <Select label="Language mix" value={brief.mix} options={MIX_LEVELS} onChange={(v) => set("mix", v)} />
          <Select label="Singers" value={brief.singers} options={SINGERS} onChange={(v) => set("singers", v)} />
          <Select label="Lyric vibe" value={brief.lyricVibe} options={LYRIC_VIBES} onChange={(v) => set("lyricVibe", v)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Mood (optional)</label>
            <input className="field" placeholder="playful, nostalgic, fiery…" value={brief.mood} onChange={(e) => set("mood", e.target.value)} />
          </div>
          <div>
            <label className="label">Extra notes (optional)</label>
            <input className="field" placeholder="include the word 'Godavari'…" value={brief.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={brief.useTrends} onChange={(e) => set("useTrends", e.target.checked)} />
          Add a touch of what&apos;s happening this week (trend radar)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={brief.useLiterature} onChange={(e) => set("useLiterature", e.target.checked)} />
          Also borrow classical imagery (Annamayya, Vemana, Tyagaraja…)
        </label>
        <button className="btn-primary w-full text-base" disabled={running || brief.theme.trim().length < 3}>
          {running ? "Writing your song…" : "Write my song"}
        </button>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </form>

      <aside className="card h-fit">
        <h2 className="font-semibold text-maroon">How it&apos;s written</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {STEP_ORDER.filter(
            (s) =>
              (s !== "literature" || brief.useLiterature) &&
              (s !== "trends" || (brief.useTrends && brief.lyricVibe !== "timeless")),
          ).map((s) => {
            const isDone = done.includes(s);
            const isNow = current === s && !isDone;
            return (
              <li key={s} className="flex items-start gap-2">
                <span
                  className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border ${
                    isDone ? "border-green-600 bg-green-600" : isNow ? "animate-pulse border-saffron bg-saffron" : "border-maroon/30"
                  }`}
                />
                <span className={isNow ? "font-semibold" : isDone ? "text-ink/60" : "text-ink/80"}>
                  {STEP_TEXT[s]}
                  {isNow && running && stepStart && now > stepStart && (
                    <span className="ml-1 font-normal text-ink/50">· {Math.floor((now - stepStart) / 1000)}s</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        {trends && trends.length > 0 && (
          <div className="mt-4 border-t border-maroon/10 pt-3">
            <p className="label">This week&apos;s radar — click to use as a theme</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {trends.slice(0, 10).map((t, i) => (
                <li key={i}>
                  <button
                    type="button"
                    title={`${t.why_relatable} — ${t.song_image}`}
                    onClick={() =>
                      set("theme", brief.theme ? `${brief.theme}\nModern touch: ${t.title} (${t.song_image})` : `${t.title}: ${t.why_relatable}`)
                    }
                    className="rounded-full bg-cream px-2.5 py-1 text-xs text-maroon hover:bg-saffron/20"
                  >
                    {t.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {trends === null && <p className="mt-4 text-xs text-ink/40">Loading this week&apos;s trends…</p>}
        {hooks.length > 0 && (
          <div className="mt-4 border-t border-maroon/10 pt-3">
            <p className="label">Hook options (best first)</p>
            <ul className="space-y-1">
              {hooks.map((h, i) => (
                <li key={i} className={`font-telugu text-sm ${i === 0 ? "font-bold text-maroon" : "text-ink/60"}`}>
                  {i === 0 ? "★ " : ""}
                  {h.telugu}
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
