"use client";
import { memo, useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { effectiveMs, histogram, rollingAverage } from "@/engines/timer-engine";
import type { SolveRow } from "@/lib/database";

const sec = (ms: number | null) => (ms === null || !Number.isFinite(ms) ? null : +(ms / 1000).toFixed(2));
const AXIS = { stroke: "#9aa0a6", fontSize: 11 };

export const TimesChart = memo(function TimesChart({ solves }: { solves: SolveRow[] }) {
  const data = useMemo(() => {
    const ao5 = rollingAverage(solves, 5);
    const ao12 = rollingAverage(solves, 12);
    return solves.map((s, i) => ({ n: i + 1, time: sec(effectiveMs(s)), ao5: sec(ao5[i]), ao12: sec(ao12[i]) }));
  }, [solves]);
  if (data.length < 2) return <Empty text="Do a few solves to see your progress graph." />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="#2a2e33" vertical={false} />
        <XAxis dataKey="n" {...AXIS} />
        <YAxis {...AXIS} domain={["auto", "auto"]} />
        <Tooltip contentStyle={{ background: "#1c1f23", border: "1px solid #2a2e33" }} formatter={(v) => (v === null ? "DNF" : `${v}s`)} />
        <ReferenceLine y={20} stroke="#c6f432" strokeDasharray="4 4" label={{ value: "sub-20", fill: "#c6f432", fontSize: 10, position: "insideTopRight" }} />
        <ReferenceLine y={30} stroke="#9aa0a6" strokeDasharray="4 4" label={{ value: "sub-30", fill: "#9aa0a6", fontSize: 10, position: "insideTopRight" }} />
        <Line dataKey="time" stroke="#c3c7cc" strokeWidth={1} dot={{ r: 1.5 }} isAnimationActive={false} connectNulls={false} />
        <Line dataKey="ao5" stroke="#c6f432" strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line dataKey="ao12" stroke="#5aa9ff" strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
});

export const TimesHistogram = memo(function TimesHistogram({ solves }: { solves: SolveRow[] }) {
  const data = useMemo(() => histogram(solves).map((b) => ({ s: `${b.from / 1000}`, count: b.count })), [solves]);
  if (solves.length < 3 || !data.length) return <Empty text="Histogram appears after a few solves." />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
        <CartesianGrid stroke="#2a2e33" vertical={false} />
        <XAxis dataKey="s" {...AXIS} />
        <YAxis allowDecimals={false} {...AXIS} />
        <Tooltip contentStyle={{ background: "#1c1f23", border: "1px solid #2a2e33" }} labelFormatter={(l) => `${l}–${Number(l) + 1}s`} />
        <Bar dataKey="count" fill="#c6f432" radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
});

function Empty({ text }: { text: string }) {
  return <div className="flex h-[220px] items-center justify-center text-sm text-muted">{text}</div>;
}
