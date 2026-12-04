import { Planned } from "@/components/ui/card";
export default function ProgressPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Progress</h1>
      <Planned milestone={7}>Trends, per-stage analysis, weakness detection and the adaptive Road to Sub-20.</Planned>
    </div>
  );
}
