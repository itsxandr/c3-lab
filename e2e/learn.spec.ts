import { expect, test } from "@playwright/test";

test("lesson renders verified demo and can be completed", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("link", { name: /3 · One edge from anywhere/ }).click();
  await expect(page.locator("twisty-player").first()).toBeAttached({ timeout: 20_000 });
  await page.getByRole("button", { name: "Mark lesson complete" }).click();
  await expect(page.getByText(/Completed/)).toBeVisible();
});

test("cross lab: wrong plan is rejected, optimal solutions are shown", async ({ page }) => {
  await page.goto("/learn/cross-lab");
  await expect(page.getByTestId("cross-scramble")).not.toHaveText("…", { timeout: 30_000 });
  await page.getByPlaceholder("e.g. D R' F D2").fill("U");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("That doesn't solve the cross.")).toBeVisible();
  await expect(page.getByText(/Optimal \(\d moves\)/)).toBeVisible();
  await expect(page.getByText("Optimal by colour")).toBeVisible();
});

test("cross lab: typing the optimal solution is accepted as optimal", async ({ page }) => {
  await page.goto("/learn/cross-lab?mode=drill");
  await expect(page.getByTestId("cross-scramble")).not.toHaveText("…", { timeout: 30_000 });
  await page.getByRole("button", { name: "Show me" }).click();
  const sol = (await page.getByTestId("optimal-solution").first().textContent())!.trim();
  await page.getByRole("button", { name: "Try this one again" }).click();
  await page.getByPlaceholder("e.g. D R' F D2").fill(sol);
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText(/^Optimal! \d+ moves\.$/)).toBeVisible();
});
