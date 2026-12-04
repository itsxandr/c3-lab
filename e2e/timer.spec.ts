import { expect, test, type Page } from "@playwright/test";

const SETTINGS = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ state: { inspection: false, holdToStartMs: 100, showScrambleImage: false, ...over }, version: 1 });

async function open(page: Page, over: Record<string, unknown> = {}) {
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("c3lab.settings", s);
      sessionStorage.setItem("seeded", "1");
    }
  }, SETTINGS(over));
  await page.goto("/timer");
  await expect(page.getByTestId("scramble")).not.toHaveText(/Generating/, { timeout: 30_000 });
}

async function solve(page: Page, ms = 300) {
  await page.keyboard.down("Space");
  await page.waitForTimeout(180);
  await page.keyboard.up("Space");
  await page.waitForTimeout(ms);
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await page.waitForTimeout(150);
}


test("keyboard solves are recorded, stats update, and persist after refresh", async ({ page }) => {
  await open(page);
  const first = await page.getByTestId("scramble").textContent();
  for (let i = 0; i < 5; i++) await solve(page, 250);
  await expect(page.getByText("5/5")).toBeVisible();
  expect(await page.getByTestId("scramble").textContent()).not.toBe(first);
  // ao5 exists now (not —)
  const ao5Row = page.locator("tr", { has: page.locator("td", { hasText: /^ao5$/ }) });
  await expect(ao5Row.locator("td").nth(1)).toHaveText(/^\d+\.\d{2}$/);
  await page.reload();
  await expect(page.getByText("5/5")).toBeVisible();
});

test("no missed or double starts across 12 quick solves", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 12; i++) await solve(page, 120);
  await expect(page.getByText("12/12")).toBeVisible();
});

test("too-short hold does not start the timer", async ({ page }) => {
  await open(page, { holdToStartMs: 600 });
  await page.keyboard.down("Space");
  await page.waitForTimeout(100);
  await page.keyboard.up("Space");
  await page.waitForTimeout(300);
  await expect(page.getByTestId("timer-display")).toHaveText("0.00");
});

test("penalty shortcuts and delete with undo", async ({ page }) => {
  await open(page);
  await solve(page, 300);
  await page.keyboard.press("Alt+Digit2");
  await expect(page.getByTestId("timer-display")).toHaveText(/\+$/);
  await page.keyboard.press("Alt+Digit3");
  await expect(page.getByTestId("timer-display")).toHaveText(/^DNF/);
  await page.keyboard.press("Control+KeyZ");
  await expect(page.getByText("0/0")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("0/1")).toBeVisible();
});

test("sessions: create, switch, rename", async ({ page }) => {
  await open(page);
  await solve(page);
  await page.getByTitle("New session").click();
  await page.getByPlaceholder("Session name").fill("OH practice");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByLabel("Session")).toHaveValue(/.+/);
  await expect(page.getByText("0/0")).toBeVisible();
  await page.getByLabel("Session").selectOption({ label: "Main 3x3" });
  await expect(page.getByText("1/1")).toBeVisible();
});

test("split mode records cross/F2L/OLL/PLL", async ({ page }) => {
  await open(page, { splitMode: true });
  await page.keyboard.down("Space");
  await page.waitForTimeout(180);
  await page.keyboard.up("Space");
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(150);
    await page.keyboard.press("Space");
  }
  await expect(page.getByText("1/1")).toBeVisible();
  await page.getByTestId("solve-row").first().click();
  const modal = page.locator("[data-modal-open]");
  for (const s of ["cross", "f2l", "oll", "pll"]) await expect(modal.getByText(s, { exact: true })).toBeVisible();
});

test("PLL training mode labels the scramble and reveals the case", async ({ page }) => {
  await open(page);
  await page.getByLabel("Scramble mode").selectOption("pll");
  await expect(page.getByText(/Training setup/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("scramble")).toHaveText(/^([URFDLB]['2]?\s?)+$/);
  await solve(page);
  await expect(page.getByText(/Case was/)).toBeVisible();
});

test("imports a csTimer export into a new session", async ({ page }) => {
  await open(page);
  const cs = { session1: [[[0, 41230], "R U F", "", 1700000000], [[2000, 39000], "L D B", "", 1700000100]], properties: { sessionData: JSON.stringify({ 1: { name: "old" } }) } };
  await page.getByRole("button", { name: /Import/ }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "cstimer.txt", mimeType: "text/plain", buffer: Buffer.from(JSON.stringify(cs)) });
  await expect(page.getByText("csTimer: old · 2 solves")).toBeVisible();
  await page.getByRole("button", { name: "Import 2 solves" }).click();
  await page.getByLabel("Session").selectOption({ label: "csTimer: old" });
  await expect(page.getByText("2/2")).toBeVisible();
});

test("3D lab renders the cube player", async ({ page }) => {
  await page.goto("/cube-lab?case=pll-t");
  await expect(page.locator("twisty-player")).toHaveCount(1, { timeout: 20_000 });
});
