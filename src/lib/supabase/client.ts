"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const accountsConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;
/** The browser Supabase client, or null when the app is running without accounts (no env vars). */
export function getSupabase(): SupabaseClient | null {
  if (!accountsConfigured) return null;
  client ??= createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return client;
}
