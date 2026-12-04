/** Format ms as s.cc / m:ss.cc (precision 2) or with milliseconds (precision 3). Truncates like WCA. */
export function formatMs(ms: number | null | undefined, precision: 2 | 3 = 2): string {
  if (ms === null || ms === undefined) return "—";
  if (!Number.isFinite(ms)) return "DNF";
  const unit = precision === 3 ? 1 : 10;
  const truncated = Math.floor(ms / unit) * unit;
  const totalSec = truncated / 1000;
  const m = Math.floor(totalSec / 60);
  const sec = (totalSec - m * 60).toFixed(precision);
  return m ? `${m}:${sec.padStart(precision + 3, "0")}` : sec;
}

export function formatSolve(s: { timeMs: number; penalty: "none" | "+2" | "DNF" }, precision: 2 | 3 = 2): string {
  if (s.penalty === "DNF") return `DNF(${formatMs(s.timeMs, precision)})`;
  if (s.penalty === "+2") return `${formatMs(s.timeMs + 2000, precision)}+`;
  return formatMs(s.timeMs, precision);
}
