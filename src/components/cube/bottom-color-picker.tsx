"use client";
import { useSettings } from "@/stores/settings";

/** Which colour you keep on the bottom while solving. Turns every algorithm and case view. */
export function BottomColorPicker({ className = "" }: { className?: string }) {
  const bottom = useSettings((s) => s.bottomColor);
  const set = useSettings((s) => s.set);
  return (
    <div className={className} data-testid="bottom-color">
      <div className="mb-1 text-xs text-muted">Bottom colour</div>
      <div className="flex gap-2">
        {(["white", "yellow"] as const).map((c) => (
          <button
            key={c}
            onClick={() => set({ bottomColor: c })}
            aria-pressed={bottom === c}
            data-testid={`bottom-${c}`}
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm capitalize ${bottom === c ? "border-lime text-lime" : "border-line text-silver"}`}
          >
            <span className={`h-3 w-3 rounded-sm border border-black/30 ${c === "white" ? "bg-white" : "bg-yellow-300"}`} />
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
