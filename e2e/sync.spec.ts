import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/**
 * Two "devices" (browser contexts) sign in to the same account and must end up with the same data.
 * Supabase is replaced by an in-memory fake served through request interception, so this needs a build
 * made with NEXT_PUBLIC_SUPABASE_URL=https://fake.supabase.test NEXT_PUBLIC_SUPABASE_ANON_KEY=test
 * and E2E_FAKE_SUPABASE=1 when running Playwright.
 */
const BASE = "https://fake.supabase.test";
test.skip(!process.env.E2E_FAKE_SUPABASE, "needs a build pointed at the fake Supabase");

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const USER = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "cuber@example.test", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };

function fakeSupabase() {
  const rows = new Map<string, { kind: string; id: string; data: unknown; deleted: boolean; updated_at: string }>();
  let clock = Date.UTC(2026, 0, 1) * 1000;
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USER.id, exp, role: "authenticated", aud: "authenticated", email: USER.email })}.sig`;
  const session = { access_token: token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "refresh", user: USER };
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };

  async function attach(ctx: BrowserContext) {
    await ctx.route(`${BASE}/**`, async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (url.pathname === "/auth/v1/token") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(session) });
      if (url.pathname === "/auth/v1/user") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(USER) });
      if (url.pathname === "/auth/v1/logout") return route.fulfill({ status: 204, headers: cors });
      if (url.pathname === "/rest/v1/user_data") {
        if (req.method() === "POST") {
          for (const r of JSON.parse(req.postData() ?? "[]")) {
            const t = new Date(++clock / 1000).toISOString().replace("Z", String(clock % 1000).padStart(3, "0") + "Z");
            rows.set(`${r.kind}:${r.id}`, { ...r, updated_at: t });
          }
          return route.fulfill({ status: 201, headers: cors, body: "" });
        }
        const gt = url.searchParams.get("updated_at")?.replace(/^gt\./, "");
        const limit = Number(url.searchParams.get("limit") ?? 1000);
        const out = [...rows.values()].filter((r) => !gt || r.updated_at > gt).sort((a, b) => (a.updated_at < b.updated_at ? -1 : 1)).slice(0, limit);
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(out) });
      }
      return route.fulfill({ status: 404, headers: cors, body: "{}" });
    });
  }
  return { attach, rows };
}

const SETTINGS = JSON.stringify({ state: { inspection: false, holdToStartMs: 100, showScrambleImage: false }, version: 1 });

async function device(ctx: BrowserContext) {
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem("c3lab.settings")) localStorage.setItem("c3lab.settings", s);
  }, SETTINGS);
  return ctx.newPage();
}

async function solves(page: Page, n: number) {
  await page.goto("/timer");
  await expect(page.getByTestId("scramble")).not.toHaveText(/Generating/, { timeout: 30_000 });
  for (let i = 0; i < n; i++) {
    await page.keyboard.down("Space");
    await page.waitForTimeout(180);
    await page.keyboard.up("Space");
    await page.waitForTimeout(250);
    await page.keyboard.down("Space");
    await page.keyboard.up("Space");
    await page.waitForTimeout(150);
  }
  await expect(page.getByText(`${n}/${n}`)).toBeVisible();
}

async function signIn(page: Page) {
  await page.goto("/account");
  await page.getByTestId("auth-email").fill(USER.email);
  await page.getByTestId("auth-password").fill("correct-horse-battery");
  await page.getByTestId("auth-submit").click();
  await expect(page.getByTestId("sync-status")).toContainText("Synced at", { timeout: 15_000 });
}

test("two devices on one account see the same solves, sessions and settings", async ({ browser }) => {
  const fake = fakeSupabase();
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  await fake.attach(ctxA);
  await fake.attach(ctxB);
  const a = await device(ctxA);
  const b = await device(ctxB);

  await solves(a, 3); // device A, before any account
  await signIn(a); // A's data moves into the account

  await solves(b, 2); // device B has its own default session
  await signIn(b);
  await b.goto("/timer");
  await expect(b.getByText("5/5")).toBeVisible({ timeout: 10_000 }); // merged into one session
  await expect(b.locator("select").first().locator("option")).toHaveCount(1);

  // a setting changed on B reaches A
  await b.goto("/settings");
  await b.getByTestId("bottom-yellow").click();
  await b.waitForTimeout(800);
  await b.goto("/account");
  await b.getByRole("button", { name: "Sync now" }).click();
  await expect(b.getByTestId("sync-status")).toContainText("Synced at");

  await a.goto("/account");
  await a.getByRole("button", { name: "Sync now" }).click();
  await expect(a.getByTestId("sync-status")).toContainText("Synced at");
  await a.goto("/timer");
  await expect(a.getByText("5/5")).toBeVisible({ timeout: 10_000 });
  await a.goto("/settings");
  await expect(a.getByTestId("bottom-yellow")).toHaveAttribute("aria-pressed", "true");

  // a solve deleted on A disappears on B
  await a.goto("/timer");
  await expect(a.getByText("5/5")).toBeVisible();
  await a.keyboard.press("Control+KeyZ");
  await expect(a.getByText("4/4")).toBeVisible();
  await a.goto("/account");
  await a.getByRole("button", { name: "Sync now" }).click();
  await expect(a.getByTestId("sync-status")).toContainText("Synced at");
  await b.goto("/account");
  await b.getByRole("button", { name: "Sync now" }).click();
  await expect(b.getByTestId("sync-status")).toContainText("Synced at");
  await b.goto("/timer");
  await expect(b.getByText("4/4")).toBeVisible({ timeout: 10_000 });

  await ctxA.close();
  await ctxB.close();
});
