import { expect, test } from "@playwright/test";

test("dashboard shows the starter plan, completing an item earns XP, budget re-flows", async ({ page }) => {
  await page.goto("/");
  const items = page.getByTestId("plan-item");
  await expect(items).toHaveCount(5);
  await expect(items.last()).toHaveAttribute("data-kind", "timed-solves");
  await expect(page.getByText("Today's training · 35 min")).toBeVisible();

  await page.getByTestId("plan-minutes").selectOption("60");
  await expect(page.getByText("Today's training · 60 min")).toBeVisible();

  await page.getByRole("button", { name: /Mark .* done/ }).first().click();
  await expect(page.getByText("1/5 done")).toBeVisible();
  await page.getByText("Why this plan?").click();
  await expect(page.getByTestId("plan-why")).toContainText("Due reviews always come first");

  await page.goto("/progress");
  await expect(page.getByText("Level").first()).toBeVisible();
  await expect(page.getByText("15 total")).toBeVisible(); // one completed plan item = 15 XP
  await expect(page.getByTestId("road").locator("li")).toHaveCount(8);
  await expect(page.getByTestId("quests").locator("li")).toHaveCount(3);
  await expect(page.getByTestId("achievements").locator("li").first()).toBeVisible();
});

test("learning a set puts due reviews into the plan", async ({ page }) => {
  await page.goto("/training");
  const set = page.locator("section", { has: page.getByRole("heading", { name: "2-Look PLL" }) });
  await set.getByRole("button", { name: "Learn all" }).click();
  await expect(set.getByText("6/6 learning")).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("plan-items")).toContainText(/Review \d+ due card/);
  await expect(page.getByTestId("plan-item").first()).toHaveAttribute("data-kind", "review");
});
