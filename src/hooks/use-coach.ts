"use client";
/** Loads everything the coach needs from the local database and derives plan, rank, XP and more. */
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ALL_CASES, ALL_SETS } from "@/data/algorithms";
import { buildQueue, caseById } from "@/engines/training-engine";
import { crossStats, dayKey, stageShares, weakCases } from "@/engines/coach-engine/analytics";
import { buildPlan, type PlanItem } from "@/engines/coach-engine/plan";
import { achievements, activeDays, computeXp, dailyQuests, levelFromXp, streaks, type GameInputs } from "@/engines/coach-engine/gamification";
import { evaluateRank, roadToSub20 } from "@/engines/coach-engine/progress";
import { assumedLessons, DEFAULT_GOAL_MS } from "@/engines/coach-engine/profile";
import { activeCaseIds, activeSetIds, quizzableCaseIds, trackFor } from "@/engines/training-engine/curriculum";
import { bestAverage, bestSingle } from "@/engines/timer-engine";
import { db } from "@/lib/database";

export const DEFAULT_PLAN_MINUTES = 35;
const PLAN_LENGTHS = [10, 20, 35, 45, 60, 90];

export function useCoach() {
  const solves = useLiveQuery(() => db().solves.orderBy("createdAt").toArray(), []);
  const logs = useLiveQuery(() => db().reviewLogs.toArray(), []);
  const cards = useLiveQuery(() => db().reviewCards.toArray(), []);
  const userAlgs = useLiveQuery(() => db().userAlgorithms.toArray(), []);
  const attempts = useLiveQuery(() => db().crossAttempts.toArray(), []);
  const lessons = useLiveQuery(() => db().lessonProgress.toArray(), []);
  const plans = useLiveQuery(() => db().dailyPlans.toArray(), []);
  const profiles = useLiveQuery(() => db().profile.toArray(), []);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  return useMemo(() => {
    if (!solves || !logs || !cards || !userAlgs || !attempts || !lessons || !plans || !profiles || !now) return null;
    const profile = profiles[0] ?? null;
    const today = dayKey(now);
    const todayPlan = plans.find((p) => p.date === today);
    const preferred = profile ? PLAN_LENGTHS.reduce((a, b) => (Math.abs(b - profile.dailyMinutes) < Math.abs(a - profile.dailyMinutes) ? b : a)) : DEFAULT_PLAN_MINUTES;
    const minutes = todayPlan?.minutes ?? preferred;
    const nameOf = (id: string) => caseById(id)?.name ?? id;

    const cross = crossStats(attempts);
    const realAo12 = solves.length >= 12 ? bestAverage(solves, 12) : null;
    // until there are 12 real solves, fall back to the average the user reported in onboarding
    const bestAo12 = realAo12 !== null && Number.isFinite(realAo12) ? realAo12 : profile?.startAvgMs ?? null;
    const memorized: Record<string, number> = {};
    for (const set of ALL_SETS) {
      memorized[set.id] = set.cases.filter((c) => ["memorized", "consistent", "mastered"].includes(userAlgs.find((u) => u.caseId === c.id)?.status ?? "")).length;
    }
    const rank = evaluateRank({ bestAo12, cross, lessonsDone: [...lessons.map((l) => l.lessonId), ...assumedLessons(profile)], memorized, assumedCrossOk: !!profile && profile.cross !== "none" });

    // only what the user's method covers (plus sets they added), and only cases they have studied
    const active = activeCaseIds(profile);
    const learning = quizzableCaseIds({ userAlgs, cardCaseIds: cards.map((c) => c.caseId), active });
    // started = studied or has review history; old "Learn all" rows with neither still need study
    const reviewed = new Set(cards.map((c) => c.caseId));
    const started = new Set(userAlgs.filter((u) => u.studiedAt != null || reviewed.has(u.caseId)).map((u) => u.caseId));
    // due cards plus up to 10 first-time cards for cases you are learning (same default as the Training page)
    const dueReviews = buildQueue({ learning, cards, now, newLimit: 10 }).length;
    const recallLogs = logs.filter((l) => l.skill === "recall").slice(-30);
    const recallAccuracy = recallLogs.length >= 5 ? recallLogs.filter((l) => l.grade >= 2).length / recallLogs.length : null;
    const weak = weakCases(logs, nameOf, now);
    // the next two sets of the user's curriculum that still have cases to study (CFOP F2L is the coach's own
    // "F2L practice" item, so it is not offered as an algorithm to learn here)
    const sets = activeSetIds(profile).filter((sid) => sid !== "f2l" && ALL_SETS.find((s) => s.id === sid)!.cases.some((x) => !started.has(x.id))).slice(0, 2);
    const nextCases = sets.flatMap((sid) => {
      const c = ALL_SETS.find((s) => s.id === sid)!.cases.find((x) => !started.has(x.id));
      return c ? [{ id: c.id, name: `${ALL_SETS.find((s) => s.id === sid)!.label} · ${c.name}`, setId: sid }] : [];
    });
    const newToday = userAlgs.filter((u) => u.status === "learning" && dayKey(u.updatedAt) === today).length;
    const shares = stageShares(solves);
    const plan: PlanItem[] = buildPlan({ rank: rank.rank, dueReviews, recallAccuracy, stageShares: shares, cross, weak, nextCases, newToday, solveCount: solves.length, beginner: trackFor(profile) === "beginner" }, minutes);

    const planItemsCompleted = plans.map((p) => ({ date: p.date, count: p.completed.length }));
    const game: GameInputs = {
      solves, reviews: logs, crossAttempts: attempts, lessons,
      statuses: userAlgs.map((u) => ({ caseId: u.caseId, status: u.status })),
      planItemsCompleted, bestAo12: realAo12 !== null && Number.isFinite(realAo12) ? realAo12 : null, bestSingle: bestSingle(solves), now,
    };
    const xp = computeXp(game);
    return {
      now, today, minutes, plan, completed: new Set(todayPlan?.completed ?? []),
      rank, profile, goalMs: profile?.goalMs ?? DEFAULT_GOAL_MS, road: roadToSub20(solves, { goalMs: profile?.goalMs ?? DEFAULT_GOAL_MS, baselineMs: profile?.startAvgMs ?? null }), cross, shares, weak, dueReviews,
      xp, level: levelFromXp(xp.total), streak: streaks(activeDays(game), now), quests: dailyQuests(game), achievements: achievements(game),
      counts: { solves: solves.length, reviews: logs.length, cases: ALL_CASES.length },
      solves, memorized,
    };
  }, [solves, logs, cards, userAlgs, attempts, lessons, plans, profiles, now]);
}
