"use client";
import { useState } from "react";
import { Button } from "@/components/ui/modal";
import { Card } from "@/components/ui/card";
import { getSupabase } from "@/lib/supabase/client";
import { signOut, syncNow, useAuth } from "@/lib/sync/manager";

type Mode = "signin" | "signup" | "forgot";
const input = "w-full rounded-lg border border-line bg-card-2 px-3 py-2 text-sm";

export function AccountView() {
  const { configured, ready, user, recovery, syncing, lastSyncedAt, error } = useAuth();
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Account</h1>
        <p className="text-sm text-muted">Sign in to keep your solves, sessions, algorithm progress and reviews on every device. The app still works offline and without an account.</p>
      </header>
      {!configured ? (
        <Card title="Accounts not set up yet">
          <p className="text-sm text-muted" data-testid="accounts-off">Sign-in is not switched on for this copy of the app. Your data stays on this device.</p>
        </Card>
      ) : !ready ? (
        <p className="text-sm text-muted">Checking your session…</p>
      ) : recovery ? (
        <NewPassword />
      ) : user ? (
        <SignedIn email={user.email ?? ""} syncing={syncing} lastSyncedAt={lastSyncedAt} error={error} />
      ) : (
        <AuthForm />
      )}
    </div>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    const redirectTo = `${window.location.origin}/account`;
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: "Check your email for a confirmation link, then sign in." });
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        setMsg({ ok: true, text: "If that email has an account, a reset link is on its way." });
      }
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Something went wrong" });
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Reset password";
  return (
    <Card title={title}>
      <form onSubmit={submit} className="flex flex-col gap-3" data-testid="auth-form">
        <label className="text-sm">
          Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1`} data-testid="auth-email" />
        </label>
        {mode !== "forgot" && (
          <label className="text-sm">
            Password
            <input type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} mt-1`} data-testid="auth-password" />
            {mode === "signup" && <span className="text-xs text-muted">At least 8 characters.</span>}
          </label>
        )}
        {msg && <p role="status" className={`text-sm ${msg.ok ? "text-lime" : "text-danger"}`} data-testid="auth-message">{msg.text}</p>}
        <Button type="submit" variant="primary" disabled={busy} data-testid="auth-submit">{busy ? "Please wait…" : title}</Button>
      </form>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
        {mode !== "signin" && <button className="hover:text-ink" onClick={() => { setMode("signin"); setMsg(null); }}>Have an account? Sign in</button>}
        {mode !== "signup" && <button className="hover:text-ink" onClick={() => { setMode("signup"); setMsg(null); }} data-testid="to-signup">New here? Create an account</button>}
        {mode === "signin" && <button className="hover:text-ink" onClick={() => { setMode("forgot"); setMsg(null); }}>Forgot password?</button>}
      </div>
      <p className="mt-4 text-xs text-muted">
        The first time you sign in, the solves and progress already on this device move into your account. Signing in to a different account on this device replaces what is stored here with that account&apos;s data.
      </p>
    </Card>
  );
}

function NewPassword() {
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.auth.updateUser({ password });
    if (error) return setMsg(error.message);
    useAuth.setState({ recovery: false });
  };
  return (
    <Card title="Choose a new password">
      <form onSubmit={save} className="flex flex-col gap-3">
        <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} aria-label="New password" />
        {msg && <p className="text-sm text-danger">{msg}</p>}
        <Button type="submit" variant="primary">Save password</Button>
      </form>
    </Card>
  );
}

function SignedIn({ email, syncing, lastSyncedAt, error }: { email: string; syncing: boolean; lastSyncedAt: number | null; error: string | null }) {
  return (
    <Card title="Signed in">
      <p className="text-sm" data-testid="account-email">{email}</p>
      <p className="mt-2 text-sm text-muted" data-testid="sync-status">
        {syncing ? "Syncing…" : error ? <span className="text-danger">Sync problem: {error}</span> : lastSyncedAt ? `Synced at ${new Date(lastSyncedAt).toLocaleTimeString()}` : "Waiting to sync"}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => void syncNow()} disabled={syncing}>Sync now</Button>
        <Button variant="danger" onClick={() => void signOut()}>Sign out</Button>
      </div>
      <p className="mt-4 text-xs text-muted">Changes upload a few seconds after you make them and are pulled in when you return to the app. Timer settings and shortcuts stay per device for now.</p>
    </Card>
  );
}
