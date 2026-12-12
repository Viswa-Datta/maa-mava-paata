import Link from "next/link";

const STEPS = [
  ["1", "Tell the story", "Situation, mood, era vibe, how much English/Hindi to mix in."],
  ["2", "AI lyricist writes", "5 hook options → full song → strict review → polished lyrics with prasa and meter."],
  ["3", "Tweak any part", "Edit lines yourself or regenerate just the pallavi or one charanam."],
  ["4", "Hear it sung", "Generate audio with MiniMax, Lyria or ElevenLabs and compare takes."],
];

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-gradient-to-br from-maroon to-maroon-dark p-8 text-cream shadow-lg sm:p-12">
        <p className="font-telugu text-4xl font-extrabold leading-tight text-gold sm:text-5xl">
          మీ కథ… మా పాట.
        </p>
        <h1 className="mt-3 max-w-2xl text-2xl font-bold sm:text-3xl">
          Original Telugu film-style songs — catchy hooks, real rhyme, sung by AI.
        </h1>
        <p className="mt-3 max-w-2xl text-cream/80">
          Built on a songwriting rulebook from Telugu cinema craft — pallavi-first hooks, prasa, singable meter
          and tasteful English/Hindi bits — not random words stitched together.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/create" className="btn-accent text-base">Write a song</Link>
          <Link href="/songs" className="btn border border-cream/30 text-cream hover:bg-white/10">My songs</Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(([n, title, body]) => (
          <div key={n} className="card">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-saffron font-bold">{n}</div>
            <h3 className="mt-3 font-semibold text-maroon">{title}</h3>
            <p className="mt-1 text-sm text-ink/70">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
