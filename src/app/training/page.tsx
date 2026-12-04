import { Planned } from "@/components/ui/card";
export default function TrainingPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Training</h1>
      <Planned milestone={5}>FSRS reviews with separate recognition, recall and execution scores. The engine and storage already exist (src/engines/retention-engine).</Planned>
    </div>
  );
}
