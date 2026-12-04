"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Twisty } from "@/components/cube/twisty";
import { ALL_CASES } from "@/data/algorithms";
import { invertAlg } from "@/engines/cube-engine";

const STICKER: Record<string, string> = { pll: "PLL", "2lk-pll": "PLL", oll: "OLL", "2lk-oll": "OLL", f2l: "F2L", cross: "Cross" };

export function CubeLab() {
  const params = useSearchParams();
  const [caseId, setCaseId] = useState(params.get("case") ?? "pll-t");
  const [algIdx, setAlgIdx] = useState(0);
  const [speed, setSpeed] = useState(1);
  const c = useMemo(() => ALL_CASES.find((x) => x.id === caseId) ?? ALL_CASES[0], [caseId]);
  const alg = c.algs[algIdx] ?? c.algs[0];
  const setup = c.setup ?? invertAlg(c.algs[0]);

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[1fr_320px] gap-6">
      <div className="aspect-square max-h-[70vh] rounded-2xl border border-line bg-card">
        <Twisty alg={alg} setup={setup} stickering={STICKER[c.stage]} tempoScale={speed} className="h-full w-full" />
      </div>
      <aside className="flex flex-col gap-4">
        <select value={caseId} onChange={(e) => { setCaseId(e.target.value); setAlgIdx(0); }} className="rounded-lg border border-line bg-card-2 p-2">
          {ALL_CASES.map((x) => (
            <option key={x.id} value={x.id}>{x.stage.toUpperCase()} · {x.name}</option>
          ))}
        </select>
        <div className="rounded-xl border border-line bg-card p-4">
          <div className="text-xs text-muted mb-1">Algorithm</div>
          {c.algs.map((a, i) => (
            <button key={a} onClick={() => setAlgIdx(i)} className={`block w-full text-left font-mono text-sm py-1 ${i === algIdx ? "text-lime" : "text-silver"}`}>{a}</button>
          ))}
          {c.recognition && <p className="mt-3 text-sm text-muted">{c.recognition}</p>}
          <div className="mt-3 text-[10px] uppercase tracking-wider text-lime-dim">{c.verification}</div>
        </div>
        <label className="text-sm text-muted">
          Speed {speed.toFixed(1)}×
          <input type="range" min={0.25} max={3} step={0.25} value={speed} onChange={(e) => setSpeed(+e.target.value)} className="w-full accent-[#c6f432]" />
        </label>
        <p className="text-xs text-muted">Use the player controls to play, step and scrub. Drag the cube to rotate the camera.</p>
      </aside>
    </div>
  );
}
