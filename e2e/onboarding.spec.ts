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
  await expect(set.getByText("6/6 studied · 6 in quizzes")).toBeVisible();
});

test("beginner's method: no CFOP F2L in onboarding or training unless added", async ({ page }) => {
  await page.goto("/onboarding");
  await page.getByTestId("goal-20").click();
  await page.getByTestId("next").click();
  await page.getByTestId("level-52000").click();
  await page.getByTestId("next").click();
  await page.getByTestId("f2l-layer-by-layer").click();
  await page.getByTestId("next").click();
  // the known-algorithms step offers the beginner's set, not the 41 F2L cases
  await expect(page.getByTestId("tab-f2l")).toHaveCount(0);
  await expect(page.getByTestId("tab-lbl")).toBeVisible();
  await page.getByTestId("to-test").click();
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("plan-items")).toContainText("First two layers practice");
  await expect(page.getByTestId("plan-items")).not.toContainText("F2L practice");

  await page.goto("/training");
  await expect(page.getByTestId("method-banner")).toContainText("Beginner's method");
  await expect(page.getByTestId("set-lbl")).toBeVisible();
  await expect(page.getByTestId("set-f2l")).toHaveCount(0);
  await expect(page.getByTestId("set-pll")).toHaveCount(0);
  await expect(page.getByTestId("more-sets")).toContainText("F2L");

  // the coach's "learn next" opens study mode on the first beginner case
  await page.goto("/");
  await page.getByTestId("plan-items").getByText(/Learn: Beginner's first two layers/).first().click();
  await expect(page.getByTestId("study-name")).toHaveText("Corner on top, cross colour facing right");
  await page.getByTestId("study-close").click();

  // opting in brings F2L back
  await page.getByTestId("add-f2l").click();
  await expect(page.getByTestId("set-f2l")).toBeVisible();
});
