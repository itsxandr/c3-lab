import { AlgorithmBrowser } from "./algorithm-browser";

export default function AlgorithmsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="mb-1 text-3xl font-semibold tracking-tight">Algorithms</h1>
      <p className="mb-6 text-sm text-muted">
        Every algorithm below is checked on real cube state (it keeps the cross and F2L, solves its case, and every set has the right number of distinct cases).
        Names and numbering of OLL and F2L cases are still waiting for a human cross-check.
      </p>
      <AlgorithmBrowser />
    </div>
  );
}
