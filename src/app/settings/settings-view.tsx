"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/modal";
import { BottomColorPicker } from "@/components/cube/bottom-color-picker";
import { ACTION_LABELS, comboOf, DEFAULT_KEYS, prettyCombo, useSettings, type Action } from "@/stores/settings";

/** Shortcuts we refuse to bind because the browser/OS owns them. */
const RESERVED = ["Ctrl+KeyW", "Ctrl+KeyT", "Ctrl+KeyN", "Ctrl+KeyR", "Ctrl+KeyL", "Ctrl+Tab", "F5", "Ctrl+KeyQ", "Space"];

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line py-3 last:border-0">
      <div>
        <div>{label}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`h-6 w-11 rounded-full p-0.5 transition-colors ${checked ? "bg-lime" : "bg-card-2 border border-line"}`}
    >
      <span className={`block h-5 w-5 rounded-full bg-black transition-transform ${checked ? "translate-x-5" : "bg-silver"}`} />
    </button>
  );
}

export function SettingsView() {
  const s = useSettings();
  const [capturing, setCapturing] = useState<Action | null>(null);
  const [warn, setWarn] = useState<string | null>(null);

  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      if (["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"].includes(e.code)) return;
      const combo = comboOf(e);
      if (RESERVED.includes(combo)) {
        setWarn(`${prettyCombo(combo)} is reserved by the browser or the timer.`);
      } else {
        const clash = (Object.keys(s.keys) as Action[]).find((a) => a !== capturing && s.keys[a] === combo);
        if (clash) setWarn(`${prettyCombo(combo)} was used by “${ACTION_LABELS[clash]}”; that action is now unbound.`);
        else setWarn(null);
        if (clash) s.setKey(clash, "");
        s.setKey(capturing, combo);
      }
      setCapturing(null);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [capturing, s]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Settings</h1>

      <section className="mb-8 rounded-2xl border border-line bg-card px-5">
        <h2 className="pt-4 text-xs uppercase tracking-widest text-muted">Timer</h2>
        <Row label="15 s WCA inspection" hint="+2 after 15 s, DNF after 17 s">
          <Toggle label="Inspection" checked={s.inspection} onChange={(v) => s.set({ inspection: v })} />
        </Row>
        <Row label="Inspection alerts at 8 s and 12 s">
          <Toggle label="Inspection alerts" checked={s.inspectionAlerts} onChange={(v) => s.set({ inspectionAlerts: v })} />
        </Row>
        <Row label="Alert sound">
          <Toggle label="Alert sound" checked={s.inspectionSound} onChange={(v) => s.set({ inspectionSound: v })} />
        </Row>
        <Row label="Hold time before start" hint={`${s.holdToStartMs} ms (0 = start immediately on release)`}>
          <input type="range" min={0} max={1000} step={50} value={s.holdToStartMs} onChange={(e) => s.set({ holdToStartMs: +e.target.value })} className="w-48 accent-[#c6f432]" aria-label="Hold time" />
        </Row>
        <Row label="Precision">
          <select value={s.precision} onChange={(e) => s.set({ precision: +e.target.value as 2 | 3 })} className="rounded-lg border border-line bg-card-2 px-2 py-1" aria-label="Precision">
            <option value={2}>0.01 s</option>
            <option value={3}>0.001 s</option>
          </select>
        </Row>
        <Row label="Stop timer with">
          <select value={s.stopKey} onChange={(e) => s.set({ stopKey: e.target.value as "any" | "space" })} className="rounded-lg border border-line bg-card-2 px-2 py-1" aria-label="Stop key">
            <option value="any">Any key</option>
            <option value="space">Space only</option>
          </select>
        </Row>
        <Row label="Hide time while solving">
          <Toggle label="Hide time" checked={s.hideWhileRunning} onChange={(v) => s.set({ hideWhileRunning: v })} />
        </Row>
        <Row label="Split mode" hint="While solving, press at the end of cross, F2L and OLL; the 4th press stops">
          <Toggle label="Split mode" checked={s.splitMode} onChange={(v) => s.set({ splitMode: v })} />
        </Row>
        <Row label="Timer size" hint={`${s.timerFontRem} rem`}>
          <input type="range" min={4} max={14} step={0.5} value={s.timerFontRem} onChange={(e) => s.set({ timerFontRem: +e.target.value })} className="w-48 accent-[#c6f432]" aria-label="Timer size" />
        </Row>
        <Row label="Show scramble image">
          <Toggle label="Scramble image" checked={s.showScrambleImage} onChange={(v) => s.set({ showScrambleImage: v })} />
        </Row>
      </section>

      <section className="mb-8 rounded-2xl border border-line bg-card px-5">
        <h2 className="pt-4 text-xs uppercase tracking-widest text-muted">Keyboard shortcuts</h2>
        <Row label="Start / stop" hint="Fixed: hold Space">
          <kbd className="rounded bg-card-2 px-2 py-1 text-sm">Space</kbd>
        </Row>
        {(Object.keys(ACTION_LABELS) as Action[]).map((a) => (
          <Row key={a} label={ACTION_LABELS[a]}>
            <div className="flex items-center gap-2">
              <Button onClick={() => setCapturing(a)} className="min-w-28">
                {capturing === a ? "Press keys…" : s.keys[a] ? prettyCombo(s.keys[a]) : "unbound"}
              </Button>
              {s.keys[a] !== DEFAULT_KEYS[a] && <button className="text-xs text-muted hover:text-ink" onClick={() => s.setKey(a, DEFAULT_KEYS[a])}>reset</button>}
            </div>
          </Row>
        ))}
        {warn && <p className="pb-3 text-sm text-danger">{warn}</p>}
      </section>

      <section className="mb-8 rounded-2xl border border-line bg-card px-5 py-4">
        <h2 className="text-xs uppercase tracking-widest text-muted">Cube orientation</h2>
        <p className="mb-3 mt-2 text-sm text-muted">The colour you keep on the bottom. Every algorithm, case picture and lesson is shown turned to match; the moves themselves never change. Switch any time, for example when you start on yellow.</p>
        <BottomColorPicker />
      </section>

      <section className="mb-8 rounded-2xl border border-line bg-card px-5 py-4">
        <h2 className="text-xs uppercase tracking-widest text-muted">Training profile</h2>
        <p className="mt-2 text-sm text-muted">Your goal, current level and known algorithms drive the plan. Redo the setup whenever they change; it never lowers progress you have already earned.</p>
        <a href="/onboarding" className="mt-3 inline-block rounded-lg border border-line px-3 py-1.5 text-sm hover:border-lime-dim">Redo onboarding</a>
      </section>

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted">Bluetooth smart timer / smart cube pairing: planned, not available yet.</p>
        <Button variant="danger" onClick={() => s.reset()}>Reset all settings</Button>
      </div>
    </div>
  );
}
