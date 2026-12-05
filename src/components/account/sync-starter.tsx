"use client";
import { useEffect } from "react";
import { startAccounts } from "@/lib/sync/manager";

/** Mounted once in the shell: restores the session and keeps local data in sync with the account. */
export function SyncStarter() {
  useEffect(() => {
    startAccounts();
  }, []);
  return null;
}
