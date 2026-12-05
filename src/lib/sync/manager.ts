"use client";
import type { User } from "@supabase/supabase-js";
import { db } from "@/lib/database";
import { accountsConfigured, getSupabase } from "@/lib/supabase/client";
import { queueAllLocal, syncOnce, wipeLocal, type Cursor } from "./engine";
import { supabaseRemote } from "./remote";
import { create } from "zustand";
import { DEFAULT_SETTINGS, useSettings, type Settings } from "@/stores/settings";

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
      const { merged } = await syncOnce(d, supabaseRemote(sb), cursor);
      await afterSync(merged);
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

// --- settings travel with the account (everything except which session this device has open) ---
type SyncedSettings = Omit<Settings, "currentSessionId">;
function pickSettings(s: Settings): SyncedSettings {
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) if (k !== "currentSessionId") out[k] = s[k];
  return out as SyncedSettings;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Save the current settings for the account (only when they really changed). */
async function storeSettings(force = false) {
  const d = db();
  const value = pickSettings(useSettings.getState());
  const row = await d.prefs.get("settings");
  if (!row && !force && same(value, pickSettings(DEFAULT_SETTINGS))) return; // nothing personal yet
  if (row && same(row.value, value)) return;
  await d.prefs.put({ key: "settings", value, updatedAt: Date.now() });
}

async function afterSync(merged: Map<string, string>) {
  const s = useSettings.getState();
  // the open session was folded into another one: follow it
  if (s.currentSessionId && merged.has(s.currentSessionId)) s.set({ currentSessionId: merged.get(s.currentSessionId)! });
  // settings from another device
  const row = await db().prefs.get("settings");
  if (row && !same(row.value, pickSettings(useSettings.getState()))) useSettings.getState().set(row.value as Partial<Settings>);
  else if (!row) await storeSettings();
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
  let settingsTimer: ReturnType<typeof setTimeout> | undefined;
  useSettings.subscribe((now, prev) => {
    if (!useAuth.getState().user || same(pickSettings(now), pickSettings(prev))) return;
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => void storeSettings(true), 500);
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
