import CreateForm from "@/components/CreateForm";

export default function CreatePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-maroon">Write a new song</h1>
        <p className="text-sm text-ink/70">
          Describe the moment. The AI lyricist plans it, writes five hooks, drafts, reviews and polishes — about a minute.
        </p>
      </div>
      <CreateForm />
    </div>
  );
}
