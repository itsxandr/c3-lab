"use client";
import type { User } from "@supabase/supabase-js";
import { db } from "@/lib/database";
import { accountsConfigured, getSupabase } from "@/lib/supabase/client";
import { queueAllLocal, syncOnce, wipeLocal, type Cursor } from "./engine";
import { supabaseRemote } from "./remote";
import { create } from "zustand";

const OWNER_KEY = "c3-owner";
const cursorKey = (uid: string) => `c3-sync-cursor:${uid}`;

interface AuthState {
  configured: boolean;
  ready: boolean;
  user: User | null;
  recovery: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  error: string | null;
}
export const useAuth = create<AuthState>()(() => ({ configured: accountsConfigured, ready: !accountsConfigured, user: null, recovery: false, syncing: false, lastSyncedAt: null, error: null }));

let running: Promise<void> | null = null;

/** Upload local changes and download remote ones for the signed-in user. Safe to call often. */
export function syncNow(): Promise<void> {
  const sb = getSupabase();
  const user = useAuth.getState().user;
  if (!sb || !user) return Promise.resolve();
  if (running) return running;
  const d = db();
  const cursor: Cursor = {
    get: () => localStorage.getItem(cursorKey(user.id)),
    set: (v) => localStorage.setItem(cursorKey(user.id), v),
  };
  useAuth.setState({ syncing: true });
  running = (async () => {
    try {
      await syncOnce(d, supabaseRemote(sb), cursor);
      useAuth.setState({ lastSyncedAt: Date.now(), error: null });
    } catch (e) {
      useAuth.setState({ error: e instanceof Error ? e.message : "Sync failed" });
    } finally {
      useAuth.setState({ syncing: false });
      running = null;
    }
  })();
  return running;
}

/** First contact between this browser's data and an account. */
async function adopt(user: User) {
  const d = db();
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== user.id) {
    // another account used this browser: its data is safe in its own account, so replace it
    await wipeLocal(d);
  } else if (!owner) {
    // anonymous local data moves into the account on first sign-in
    await queueAllLocal(d);
  }
  localStorage.setItem(OWNER_KEY, user.id);
}

let started = false;
/** Start listening for auth changes and keep data in sync. Call once from the app shell. */
export function startAccounts() {
  const sb = getSupabase();
  if (!sb || started || typeof window === "undefined") return;
  started = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 3000);
  };
  const setUser = async (user: User | null) => {
    useAuth.setState({ user, ready: true });
    if (user) {
      await adopt(user);
      await syncNow();
    }
  };
  sb.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") useAuth.setState({ recovery: true });
    if (event === "SIGNED_OUT") useAuth.setState({ user: null });
    else if (event === "SIGNED_IN" || event === "USER_UPDATED") void setUser(session?.user ?? null);
  });
  window.addEventListener("c3-dirty", later);
  window.addEventListener("online", () => void syncNow());
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void syncNow());
  setInterval(() => void syncNow(), 60_000);
}

export async function signOut() {
  const sb = getSupabase();
  if (!sb) return;
  await syncNow(); // push what is pending while the session is still valid
  await sb.auth.signOut();
}
