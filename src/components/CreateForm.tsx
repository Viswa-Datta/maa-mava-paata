"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ERAS, MIX_LEVELS, SINGERS, SITUATIONS, type Brief, type ChorusSet } from "@/lib/types";
import { postNdjson } from "@/lib/ndjson";
import { LYRIC_VIBES } from "@/lib/modernLife";
import type { Trend } from "@/lib/trends";

const STEP_TEXT: Record<string, string> = {
  trends: "Checking what's happening this week",
  literature: "Looking through classical literature",
  choruses: "Finding the moment and writing choruses",
  verses: "Writing the verses around your chorus",
  reading: "A fresh reader checks that every line makes sense",
  fixing: "Rewriting the lines that didn't",
  music: "Designing the music",
};

/** Small, specific moments. These give far better songs than "make a catchy party anthem". */
const EXAMPLES = [
  "She hands him her own wedding invitation and asks him to surely come",
  "Hero returns to his village for the jatara after 10 years; whole village dances with him",
  "He finally calls her, and her father picks up the phone",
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
    useTrends: false,
    lyricVibe: "genz",
  });
  const [trends, setTrends] = useState<Trend[] | null>(null);
  const [loadingTrends, setLoadingTrends] = useState(false);

  // Loaded on request only: each search uses up free Gemini quota that songs need.
  async function loadTrends() {
    setLoadingTrends(true);
    const j = await fetch("/api/trends").then((r) => r.json()).catch(() => ({}));
    setTrends(j.trends ?? []);
    setLoadingTrends(false);
  }
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [set1, setSet1] = useState<ChorusSet | null>(null);
  const [picked, setPicked] = useState(0);
  const [text, setText] = useState("");
  const [rejected, setRejected] = useState<string[]>([]);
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

  const chorusText = (i: number, from = set1) => from?.choruses[i]?.lines.map((l) => l.telugu).join("\n") ?? "";

  async function run<T>(url: string, body: unknown): Promise<T | null> {
    setRunning(true);
    setError(null);
    setStep(null);
    setStepStart(Date.now());
    try {
      return await postNdjson<T>(url, body, (s) => {
        setStep(s);
        setStepStart(Date.now());
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return null;
    }
  }

  async function getChoruses(avoid: string[]) {
    const out = await run<ChorusSet>("/api/songs/choruses", { brief, avoid });
    setRunning(false);
    if (!out) return;
    const next = { scene: out.scene, choruses: out.choruses };
    setRejected(avoid);
    setSet1(next);
    setPicked(0);
    setText(chorusText(0, next));
  }

  async function writeSong() {
    if (!set1) return;
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const changed = lines.join("\n") !== chorusText(picked);
    const out = await run<{ id: string }>("/api/songs", {
      brief,
      scene: set1.scene,
      chorus: set1.choruses[picked],
      edited: changed ? lines : undefined,
      options: set1.choruses,
    });
    if (out) router.push(`/songs/${out.id}`);
    else setRunning(false);
  }

  const progress = running && (
    <p className="rounded-lg bg-cream p-3 text-sm text-maroon" role="status">
      <span className="mr-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-saffron" />
      {step ? STEP_TEXT[step] ?? step : "Starting"}…
      {stepStart && now > stepStart && <span className="text-ink/50"> {Math.floor((now - stepStart) / 1000)}s</span>}
    </p>
  );
  const problem = error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>;

  if (set1) {
    return (
      <div className="space-y-5">
        <div className="card">
          <div className="flex items-start justify-between gap-4">
            <h2 className="font-semibold text-maroon">The moment</h2>
            <button className="text-sm font-semibold text-maroon/70 hover:text-maroon" disabled={running} onClick={() => setSet1(null)}>
              Back to the form
            </button>
          </div>
          <p className="font-telugu mt-2 leading-relaxed">{set1.scene.story_telugu}</p>
          <p className="mt-1 text-sm text-ink/60">{set1.scene.story_english}</p>
        </div>

        <div>
          <h2 className="text-lg font-bold text-maroon">Which chorus would you sing?</h2>
          <p className="text-sm text-ink/70">Read them aloud. Your ear for Telugu is better than any AI score.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {set1.choruses.map((c, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === picked}
              disabled={running}
              onClick={() => {
                setPicked(i);
                setText(chorusText(i));
              }}
              className={`card text-left ${i === picked ? "ring-2 ring-saffron" : "hover:border-saffron"}`}
            >
              {c.lines.map((l, li) => (
                <span key={li} className="font-telugu block text-lg leading-relaxed">{l.telugu}</span>
              ))}
              <span className="mt-2 block text-xs text-ink/60">{c.lines.map((l) => l.meaning).join(" / ")}</span>
            </button>
          ))}
        </div>

        <div className="card space-y-3">
          <label className="label" htmlFor="chorus">Your chorus (change any word you like)</label>
          <textarea id="chorus" className="field font-telugu min-h-32 text-lg" value={text} onChange={(e) => setText(e.target.value)} disabled={running} />
          <div className="flex flex-wrap gap-3">
            <button className="btn-primary text-base" disabled={running || !text.trim()} onClick={writeSong}>
              Write the song around this
            </button>
            <button
              className="btn-ghost"
              disabled={running}
              onClick={() => getChoruses([...rejected, ...set1.choruses.map((c) => c.lines[0]?.telugu ?? "")].slice(-30))}
            >
              None of these, try again
            </button>
          </div>
          {progress}
          {problem}
        </div>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await getChoruses([]);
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
            placeholder="One small moment. Who sings to whom, and what just happened?"
            value={brief.theme}
            onChange={(e) => set("theme", e.target.value)}
          />
          <p className="mt-1 text-xs text-ink/60">
            A real moment (&ldquo;she caught me staring at her in class&rdquo;) works much better than &ldquo;make a catchy viral song&rdquo;.
          </p>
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
          Show me choruses
        </button>
        {progress}
        {problem}
      </form>

      <aside className="card h-fit">
        <h2 className="font-semibold text-maroon">How it works</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink/80">
          <li>You describe a moment.</li>
          <li>You pick the chorus you&apos;d sing, or change it.</li>
          <li>The verses are written around it, and a fresh reader checks that every line makes sense.</li>
          <li>You generate the audio.</li>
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
        {!trends?.length && (
          <button type="button" onClick={loadTrends} disabled={loadingTrends} className="btn-ghost mt-4 w-full">
            {loadingTrends ? "Searching…" : trends ? "Nothing found, search again" : "Ideas from this week"}
          </button>
        )}
      </aside>
    </div>
  );
}
