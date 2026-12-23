import CreateForm from "@/components/CreateForm";

export default function CreatePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-maroon">Write a new song</h1>
        <p className="text-sm text-ink/70">
          Start with one small moment. You choose the chorus, then the rest is written around it.
        </p>
      </div>
      <CreateForm />
    </div>
  );
}
