"use client";
import { Card, Stat } from "@/components/ui/card";
import { TimesChart } from "@/components/timer/charts";
import { useCoach } from "@/hooks/use-coach";
import { averageOf, bestSingle, formatMs } from "@/engines/timer-engine";
import { ALL_SETS } from "@/data/algorithms";

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function ProgressView() {
  const c = useCoach();
  if (!c) return <p className="text-sm text-muted">Loading your progress…</p>;
  const { road, rank, level, xp, streak, shares } = c;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Card><Stat label="Level" value={String(level.level)} hint={`${level.into} / ${level.needed} XP to next · ${xp.total} total`} /><div className="mt-3 h-1.5 rounded-full bg-card-2"><div className="h-full rounded-full bg-lime" style={{ width: `${(level.into / level.needed) * 100}%` }} /></div></Card>
        <Card><Stat label="Streak" value={`${streak.current} d`} hint={`Best ${streak.best} days`} /></Card>
        <Card><Stat label="Single PB" value={formatMs(bestSingle(c.solves))} hint={`Ao12 ${formatMs(averageOf(c.solves, 12))}`} /></Card>
        <Card><Stat label={`Road to ${road.steps[road.steps.length - 1].label.toLowerCase()}`} value={`${road.percent}%`} hint={road.basis === "ao12" ? "By best Ao12" : road.basis === "single" ? "By best single (needs 12 solves for Ao12)" : road.basis === "profile" ? "From your onboarding estimate. Record solves to replace it." : "No solves yet"} /></Card>
      </div>

      <Card title={`Road to ${road.steps[road.steps.length - 1].label.toLowerCase()}`}>
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="road">
          {road.steps.map((s) => (
            <li key={s.label} className={`rounded-xl border p-3 ${s.reached ? "border-lime-dim bg-card-2" : s.current ? "border-lime" : "border-line"}`}>
              <div className={`font-medium ${s.reached ? "text-lime" : ""}`}>{s.reached ? "✓ " : ""}{s.label}</div>
              <div className="mt-1 text-xs text-muted">{s.focus}</div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Rank ${rank.rank} · ${rank.name}`}>
          {rank.next ? (
            <>
              <p className="mb-2 text-sm text-muted">To reach Rank {rank.next.rank} ({rank.next.name}):</p>
              <ul className="space-y-2" data-testid="rank-reqs">
                {rank.next.requirements.map((r) => (
                  <li key={r.label} className="flex items-start gap-2 text-sm">
                    <span className={r.ok ? "text-lime" : "text-muted"}>{r.ok ? "✓" : "○"}</span>
                    <span className="flex-1">{r.label}</span>
                    <span className="tabular text-muted">{r.detail}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted">Top rank reached. Keep pushing lookahead and TPS.</p>
          )}
        </Card>
        <Card title="Today's quests">
          <ul className="space-y-3" data-testid="quests">
            {c.quests.map((q) => (
              <li key={q.id}>
                <div className="flex justify-between text-sm"><span className={q.done ? "text-lime" : ""}>{q.done ? "✓ " : ""}{q.title}</span><span className="tabular text-muted">{q.progress}/{q.target}</span></div>
                <div className="mt-1 h-1 rounded-full bg-card-2"><div className="h-full rounded-full bg-lime" style={{ width: `${(q.progress / q.target) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">XP comes from reviews, lessons, Cross Lab, completed plan items and algorithm mastery. Solves earn a little, capped per day.</p>
        </Card>
      </div>

      <Card title="Solve history"><TimesChart solves={c.solves} /></Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Where your time goes">
          {shares ? (
            <ul className="space-y-2" data-testid="stage-shares">
              {(["cross", "f2l", "oll", "pll"] as const).map((k) => (
                <li key={k} className="text-sm">
                  <div className="flex justify-between"><span className="uppercase">{k}</span><span className="tabular text-muted">{pct(shares[k])}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-card-2"><div className="h-full rounded-full bg-lime" style={{ width: pct(shares[k]) }} /></div>
                </li>
              ))}
              <li className="text-xs text-muted">From {shares.n} solves with all four manual splits. Typical at your level: cross 10%, F2L 50%, OLL 15%, PLL 15%.</li>
            </ul>
          ) : (
            <p className="text-sm text-muted">Turn on split mode in Settings and record cross / F2L / OLL / PLL splits to see where your time goes.</p>
          )}
        </Card>
        <Card title="Cross efficiency">
          {c.cross ? (
            <ul className="space-y-1 text-sm" data-testid="cross-stats">
              <li className="flex justify-between"><span>Attempts</span><span className="tabular">{c.cross.attempts}</span></li>
              <li className="flex justify-between"><span>Solved</span><span className="tabular">{pct(c.cross.solvedRate)}</span></li>
              <li className="flex justify-between"><span>Average length</span><span className="tabular">{c.cross.avgMoves.toFixed(1)} moves</span></li>
              <li className="flex justify-between"><span>Over optimal</span><span className="tabular">{c.cross.avgExtraMoves.toFixed(1)} moves</span></li>
              <li className="flex justify-between"><span>Optimal rate</span><span className="tabular">{pct(c.cross.optimalRate)}</span></li>
            </ul>
          ) : (
            <p className="text-sm text-muted">Do a few rounds in the Cross Lab to see your cross efficiency.</p>
          )}
        </Card>
      </div>

      <Card title="Weak spots">
        {c.weak.length ? (
          <ul className="space-y-2" data-testid="weak-cases">
            {c.weak.map((w) => (
              <li key={w.caseId} className="flex justify-between text-sm"><span>{w.reason}</span><span className="text-muted">{w.focus} drill</span></li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing flagged. Weak cases appear after a few reviews with mistakes or slow recognition.</p>
        )}
      </Card>

      <Card title="Algorithm mastery">
        <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {ALL_SETS.map((s) => (
            <li key={s.id} className="flex justify-between"><span>{s.label}</span><span className="tabular text-muted">{c.memorized[s.id] ?? 0} / {s.cases.length} memorized</span></li>
          ))}
        </ul>
      </Card>

      <Card title={`Achievements · ${c.achievements.filter((a) => a.unlocked).length}/${c.achievements.length}`}>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="achievements">
          {c.achievements.map((a) => (
            <li key={a.id} data-unlocked={a.unlocked} className={`rounded-xl border p-3 ${a.unlocked ? "border-lime-dim" : "border-line opacity-60"}`}>
              <div className={`text-sm font-medium ${a.unlocked ? "text-lime" : ""}`}>{a.unlocked ? "★ " : ""}{a.title}</div>
              <div className="text-xs text-muted">{a.description}</div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
