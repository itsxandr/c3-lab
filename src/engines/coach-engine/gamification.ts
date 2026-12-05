/**
 * XP, levels, streaks, quests and achievements, all derived from stored data (no separate counters
 * that can drift). XP rewards real learning: reviews, lessons, cross work and completed plan items;
 * raw solves earn a little, capped per day, so grinding times is not the fastest way to level.
 */
import { dayKey } from "./analytics";

export interface GameInputs {
  solves: { createdAt: number; penalty: string }[];
  reviews: { createdAt: number; grade: number; skill: string }[];
  crossAttempts: { createdAt: number; solved: boolean; length: number; optimal: number }[];
  lessons: { lessonId: string; completedAt: number }[];
  /** current status per case */
  statuses: { caseId: string; status: string }[];
  /** plan items completed (counted per item) */
  planItemsCompleted: { date: string; count: number }[];
  bestAo12: number | null;
  bestSingle: number | null;
  now: number;
}

export const XP = {
  solve: 1,
  solveDailyCap: 30,
  reviewGood: 10,
  reviewHard: 6,
  reviewAgain: 3,
  crossSolved: 5,
  crossOptimalBonus: 5,
  lesson: 40,
  planItem: 15,
  status: { recognized: 15, memorized: 30, consistent: 50, mastered: 80 } as Record<string, number>,
};

const STATUS_STEPS = ["recognized", "memorized", "consistent", "mastered"];

export function levelFromXp(xp: number): { level: number; into: number; needed: number } {
  // Level L starts at 50 * L * (L - 1) XP: level 2 at 100, level 3 at 300, level 4 at 600 ...
  let level = 1;
  while (xp >= 50 * (level + 1) * level) level++;
  const start = 50 * level * (level - 1);
  const end = 50 * (level + 1) * level;
  return { level, into: xp - start, needed: end - start };
}

export function computeXp(g: GameInputs): { total: number; breakdown: Record<string, number>; byDay: Record<string, number> } {
  const breakdown: Record<string, number> = { solves: 0, reviews: 0, cross: 0, lessons: 0, algorithms: 0, plan: 0 };
  const byDay: Record<string, number> = {};
  const add = (cat: string, day: string, n: number) => {
    breakdown[cat] += n;
    byDay[day] = (byDay[day] ?? 0) + n;
  };

  const solvesPerDay: Record<string, number> = {};
  for (const s of g.solves) {
    const d = dayKey(s.createdAt);
    solvesPerDay[d] = (solvesPerDay[d] ?? 0) + 1;
    if (solvesPerDay[d] * XP.solve <= XP.solveDailyCap) add("solves", d, XP.solve);
  }
  for (const r of g.reviews) add("reviews", dayKey(r.createdAt), r.grade >= 3 ? XP.reviewGood : r.grade === 2 ? XP.reviewHard : XP.reviewAgain);
  for (const c of g.crossAttempts) if (c.solved) add("cross", dayKey(c.createdAt), XP.crossSolved + (c.length <= c.optimal ? XP.crossOptimalBonus : 0));
  for (const l of g.lessons) add("lessons", dayKey(l.completedAt), XP.lesson);
  // status XP is awarded for the highest status reached on each case, dated today (no history kept)
  for (const s of g.statuses) {
    const idx = STATUS_STEPS.indexOf(s.status);
    for (let i = 0; i <= idx; i++) add("algorithms", dayKey(g.now), XP.status[STATUS_STEPS[i]]);
  }
  for (const p of g.planItemsCompleted) add("plan", p.date, p.count * XP.planItem);

  return { total: Object.values(breakdown).reduce((a, b) => a + b, 0), breakdown, byDay };
}

/** Active days: any solve, review, cross attempt or lesson. */
export function activeDays(g: GameInputs): Set<string> {
  const s = new Set<string>();
  for (const x of g.solves) s.add(dayKey(x.createdAt));
  for (const x of g.reviews) s.add(dayKey(x.createdAt));
  for (const x of g.crossAttempts) s.add(dayKey(x.createdAt));
  for (const x of g.lessons) s.add(dayKey(x.completedAt));
  return s;
}

const prevDay = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d - 1, 12).getTime());
};

/** Current streak counts back from today, or from yesterday if today has no activity yet. */
export function streaks(days: Set<string>, now: number): { current: number; best: number } {
  let cur = 0;
  let key = dayKey(now);
  if (!days.has(key)) key = prevDay(key);
  while (days.has(key)) {
    cur++;
    key = prevDay(key);
  }
  let best = 0;
  for (const d of days) {
    if (days.has(prevDay(d))) continue; // not the start of a run
    let n = 0;
    let k = d;
    const next = (x: string) => {
      const [y, m, dd] = x.split("-").map(Number);
      return dayKey(new Date(y, m - 1, dd + 1, 12).getTime());
    };
    while (days.has(k)) {
      n++;
      k = next(k);
    }
    best = Math.max(best, n);
  }
  return { current: cur, best };
}

export interface Quest { id: string; title: string; progress: number; target: number; done: boolean; xp: number }

export function dailyQuests(g: GameInputs): Quest[] {
  const today = dayKey(g.now);
  const n = (xs: { createdAt: number }[]) => xs.filter((x) => dayKey(x.createdAt) === today).length;
  const mk = (id: string, title: string, progress: number, target: number, xp: number): Quest => ({ id, title, progress: Math.min(progress, target), target, done: progress >= target, xp });
  return [
    mk("solves", "Do 10 timed solves", n(g.solves), 10, 20),
    mk("reviews", "Complete 10 reviews", n(g.reviews), 10, 30),
    mk("cross", "Solve 3 crosses in Cross Lab", g.crossAttempts.filter((c) => c.solved && dayKey(c.createdAt) === today).length, 3, 20),
  ];
}

export interface Achievement { id: string; title: string; description: string; unlocked: boolean }

export function achievements(g: GameInputs): Achievement[] {
  const memorized = g.statuses.filter((s) => ["memorized", "consistent", "mastered"].includes(s.status));
  const st = streaks(activeDays(g), g.now);
  const lessonIds = g.lessons.map((l) => l.lessonId);
  const optimalCross = g.crossAttempts.filter((c) => c.solved && c.length <= c.optimal).length;
  const ao = g.bestAo12;
  const a = (id: string, title: string, description: string, unlocked: boolean): Achievement => ({ id, title, description, unlocked });
  return [
    a("first-solve", "First solve", "Record your first solve.", g.solves.length >= 1),
    a("solves-100", "Century", "Record 100 solves.", g.solves.length >= 100),
    a("solves-1000", "Grinder", "Record 1,000 solves.", g.solves.length >= 1000),
    a("sub-60", "Sub-60", "Best Ao12 under 60 seconds.", ao !== null && ao < 60000),
    a("sub-45", "Sub-45", "Best Ao12 under 45 seconds.", ao !== null && ao < 45000),
    a("sub-30", "Sub-30", "Best Ao12 under 30 seconds.", ao !== null && ao < 30000),
    a("sub-20", "Sub-20", "Best Ao12 under 20 seconds. The goal.", ao !== null && ao < 20000),
    a("first-review", "First review", "Complete a training review.", g.reviews.length >= 1),
    a("reviews-100", "Memory builder", "Complete 100 reviews.", g.reviews.length >= 100),
    a("cross-lessons", "Cross school", "Complete all five cross lessons.", ["cross-1", "cross-2", "cross-3", "cross-4", "cross-5"].every((p) => lessonIds.some((id) => id === p || id.startsWith(`${p}-`)))),
    a("optimal-cross-10", "Optimal eye", "Find 10 optimal crosses in Cross Lab.", optimalCross >= 10),
    a("first-memorized", "It stuck", "Memorize your first algorithm.", memorized.length >= 1),
    a("memorized-21", "Twenty-one", "Memorize 21 algorithms.", memorized.length >= 21),
    a("first-mastered", "Mastery", "Master an algorithm (recognition, recall and execution).", g.statuses.some((s) => s.status === "mastered")),
    a("streak-3", "Three days", "Practise 3 days in a row.", st.best >= 3),
    a("streak-7", "One week", "Practise 7 days in a row.", st.best >= 7),
    a("streak-30", "Thirty days", "Practise 30 days in a row.", st.best >= 30),
  ];
}
