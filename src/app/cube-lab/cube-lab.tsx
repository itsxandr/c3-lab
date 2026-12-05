"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { BottomColorPicker } from "@/components/cube/bottom-color-picker";
import { AlgPlayer } from "@/components/cube/alg-player";
import { ALL_CASES } from "@/data/algorithms";
import { invertAlg, notationError } from "@/engines/cube-engine";
import { db, setNotes, setPreferredAlg } from "@/lib/database";

const STICKER: Record<string, string> = { pll: "PLL", "2lk-pll": "PLL", oll: "OLL", "2lk-oll": "OLL", f2l: "F2L", cross: "Cross" };
const CUSTOM = "custom";

export function CubeLab() {
  const params = useSearchParams();
  const [caseId, setCaseId] = useState(params.get("case") ?? "pll-t");
  const [algIdx, setAlgIdx] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [customAlg, setCustomAlg] = useState("R U R' U'");
  const [customSetup, setCustomSetup] = useState("");
  const custom = caseId === CUSTOM;
  const c = useMemo(() => ALL_CASES.find((x) => x.id === caseId) ?? ALL_CASES[0], [caseId]);
  const user = useLiveQuery(() => (custom ? undefined : db().userAlgorithms.get(c.id)), [c.id, custom]);

  const customErr = custom ? notationError(customAlg) ?? notationError(customSetup) : null;
  const alg = custom ? (customErr ? "" : customAlg) : c.algs[algIdx] ?? c.algs[0];
  const setup = custom ? customSetup : c.setup ?? invertAlg(c.algs[0]);
  const stickering = custom ? "full" : STICKER[c.stage] ?? "full";

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <AlgPlayer key={`${caseId}|${alg}|${setup}`} alg={alg} setup={setup} stickering={stickering} speed={speed} stage={custom ? undefined : c.stage} />
      <aside className="flex flex-col gap-4">
        <select value={caseId} onChange={(e) => { setCaseId(e.target.value); setAlgIdx(0); }} className="rounded-lg border border-line bg-card-2 p-2" aria-label="Case">
          <option value={CUSTOM}>Custom algorithm…</option>
          {ALL_CASES.map((x) => (
            <option key={x.id} value={x.id}>{x.stage.toUpperCase()} · {x.name}</option>
          ))}
        </select>

        {custom ? (
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-card p-4">
            <label className="text-xs text-muted">Setup (applied first)
              <input value={customSetup} onChange={(e) => setCustomSetup(e.target.value)} className="mt-1 w-full rounded border border-line bg-card-2 p-2 font-mono text-sm" />
            </label>
            <label className="text-xs text-muted">Algorithm
              <input value={customAlg} onChange={(e) => setCustomAlg(e.target.value)} className="mt-1 w-full rounded border border-line bg-card-2 p-2 font-mono text-sm" />
            </label>
            {customErr && <p className="text-xs text-red-400">Invalid notation: {customErr}</p>}
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-card p-4">
            <div className="mb-1 text-xs text-muted">Algorithms</div>
            {c.algs.map((a, i) => (
              <div key={a} className="flex items-center gap-2">
                <button onClick={() => setAlgIdx(i)} className={`block flex-1 py-1 text-left font-mono text-sm ${i === algIdx ? "text-lime" : "text-silver"}`}>{a}</button>
                <button onClick={() => void setPreferredAlg(c.id, user?.preferredAlg === a ? undefined : a)} title="Set as my preferred algorithm" className={`text-xs ${user?.preferredAlg === a ? "text-lime" : "text-muted"}`}>
                  {user?.preferredAlg === a ? "★ preferred" : "☆"}
                </button>
              </div>
            ))}
            {c.recognition && <p className="mt-3 text-sm text-muted">{c.recognition}</p>}
            <div className="mt-3 text-[10px] uppercase tracking-wider text-lime-dim">{c.verification}</div>
          </div>
        )}

        {!custom && (
          <label className="text-xs text-muted">My notes
            <textarea key={c.id} defaultValue={user?.notes ?? ""} onBlur={(e) => void setNotes(c.id, e.target.value)} rows={3} placeholder="Fingertricks, recognition cues…" className="mt-1 w-full rounded border border-line bg-card-2 p-2 text-sm text-silver" />
          </label>
        )}

        <BottomColorPicker />
        <label className="text-sm text-muted">
          Speed {speed.toFixed(2)}×
          <input type="range" min={0.25} max={3} step={0.25} value={speed} onChange={(e) => setSpeed(+e.target.value)} className="w-full accent-[#c6f432]" />
        </label>
        <p className="text-xs text-muted">Shortcuts: P play/pause · ←/→ step · Home/End jump. Click any move to jump there. Drag the cube to rotate the camera.</p>
      </aside>
    </div>
  );
}
