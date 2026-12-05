import { expect, test } from "@playwright/test";
import { PLL } from "../src/data/algorithms/pll";

test("onboarding sets goal, level and known algorithms, and the plan follows", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("onboarding-banner")).toBeVisible();
  await page.getByTestId("onboarding-banner").click();

  await page.getByTestId("goal-30").click();
  await page.getByTestId("next").click();
  await page.getByTestId("level-40000").click();
  await page.getByTestId("next").click();
  await page.getByTestId("bottom-white").click();
  await page.getByTestId("cross-inspection").click();
  await page.getByTestId("f2l-intuitive").click();
  await page.getByTestId("next").click();

  await expect(page.getByTestId("alg-pick")).toHaveCount(10); // 2-Look OLL pictures
  await page.getByTestId("all-2lk-oll").click();
  await page.getByTestId("tab-2lk-pll").click();
  await page.getByTestId("all-2lk-pll").click();
  await expect(page.getByTestId("known-2lk-oll")).toHaveText("10/10");
  await page.getByTestId("tab-oll").click();
  await expect(page.getByTestId("alg-pick")).toHaveCount(57);
  await page.getByTestId("alg-pick").first().click(); // tap one picture, then untap it
  await expect(page.getByTestId("known-oll")).toHaveText("1/57");
  await page.getByTestId("alg-pick").first().click();
  await expect(page.getByTestId("known-oll")).toHaveText("0/57");
  await page.getByTestId("to-test").click();

  // answer every test case with a correct algorithm (look up by displayed name)
  const cases = page.getByTestId("test-case");
  await expect(cases).toHaveCount(5);
  const all = [...(await import("../src/data/algorithms")).ALL_CASES];
  for (let i = 0; i < 5; i++) {
    const row = cases.nth(i);
    const title = (await row.locator("div.font-medium").textContent())!;
    const c = all.find((x) => title.endsWith(`· ${x.name}`) && title.toLowerCase().startsWith(x.stage.replace("2lk-", "2lk-")))!;
    await row.getByPlaceholder("R U R' U' …").fill(c.algs[0]);
    await row.getByRole("button", { name: "Check" }).click();
    await expect(row.getByTestId("test-result")).toHaveText("Correct");
  }
  await page.getByTestId("after-test").click();
  await expect(page.getByTestId("summary")).toContainText("16 start as memorized");
  await expect(page.getByTestId("summary")).toContainText("Sub-30");
  await page.getByTestId("daily-minutes").selectOption("20");
  await page.getByTestId("finish").click();

  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("onboarding-banner")).toBeHidden();
  await expect(page.getByRole("heading", { name: /road to sub-30/i })).toBeVisible();
  await expect(page.getByText("Today's training · 20 min")).toBeVisible();
  // 2-look sets are known, so the next things to learn are full PLL cases, not 2-look ones
  await expect(page.getByTestId("plan-items")).not.toContainText("2-Look");
  expect(PLL.length).toBe(21);

  await page.goto("/training");
  const set = page.locator("section", { has: page.getByRole("heading", { name: "2-Look PLL" }) });
  await expect(set.getByText("6/6 learning")).toBeVisible();
});
