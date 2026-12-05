/** Local tables that sync to the account, with their primary-key field. */
export const SYNCED_TABLES = {
  sessions: "id",
  solves: "id",
  userAlgorithms: "caseId",
  reviewCards: "id",
  reviewLogs: "id",
  crossAttempts: "id",
  lessonProgress: "lessonId",
  dailyPlans: "date",
  profile: "id",
  prefs: "key",
} as const;
export type SyncedTable = keyof typeof SYNCED_TABLES;
