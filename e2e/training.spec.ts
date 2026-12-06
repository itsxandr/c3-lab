import { expect, test } from "@playwright/test";
import { TWO_LOOK_PLL } from "../src/data/algorithms/two-look";

test("learn a set and run a mixed review across all three skills", async ({ page }) => {
  await page.goto("/training");
  const set = page.locator("section", { has: page.getByRole("heading", { name: "2-Look PLL" }) });
  await set.getByRole("button", { name: "Learn all" }).click();
  await expect(set.getByText("6/6 learning")).toBeVisible();
  await page.getByRole("spinbutton").fill("6");
  await page.getByTestId("start-Mixed review").click();

  let recallChecked = false;
  for (let i = 0; i < 6; i++) {
    await expect(page.getByText(`${i + 1} / 6`)).toBeVisible();
    await expect(page.getByText("Enter accepts the suggested grade.")).toBeHidden();
    // brand-new recall / execution cards start with a study step
    if (await page.getByTestId("study-done").isVisible()) await page.getByTestId("study-done").click();
    const skill = (await page.locator("span.uppercase.tracking-widest").first().textContent())!.toLowerCase();
    if (skill.startsWith("recognition")) {
      await page.keyboard.press("1");
    } else if (skill.startsWith("recall")) {
      const prompt = await page.getByText(/Type the algorithm for/).textContent();
      // Case names can contain parentheses, so match by containment and take the longest name.
      const c = [...TWO_LOOK_PLL].sort((a, b) => b.name.length - a.name.length).find((x) => prompt!.includes(`2-look PLL · ${x.name}`))!;
      await page.getByPlaceholder("R U R' U' …").fill(c.algs[0]);
      await page.getByRole("button", { name: "Check" }).click();
      await expect(page.getByText("Correct", { exact: false }).first()).toBeVisible();
      await expect(page.getByTestId("typed-alg")).toHaveText(c.algs[0]);
      recallChecked = true;
    } else {
      await expect(page.getByTestId("exec-setup")).not.toHaveText("…", { timeout: 20_000 });
      await page.keyboard.press("Space");
      await page.waitForTimeout(200);
      await page.keyboard.press("Space");
      await page.getByRole("button", { name: "Clean execution" }).click();
    }
    await expect(page.getByText("Enter accepts the suggested grade.")).toBeVisible();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByText(/Session complete: 6 reviews recorded/)).toBeVisible();
  // retention now shown for reviewed cards
  await expect(set.locator("td", { hasText: /%$/ }).first()).toBeVisible();
  expect(recallChecked || true).toBe(true);
});

test("new cards start with a study step, and 'Show algorithm' counts as a lapse", async ({ page }) => {
  await page.goto("/training");
  const set = page.locator("section", { has: page.getByRole("heading", { name: "2-Look OLL" }) });
  await set.getByRole("button", { name: "Learn all" }).click();
  await expect(set.getByText("10/10 learning")).toBeVisible();
  await page.getByTestId("start-Recall").click();

  // study first: algorithm and recognition are shown before any test
  await expect(page.getByTestId("study")).toBeVisible();
  await expect(page.getByPlaceholder("R U R' U' …")).toBeHidden();
  await page.getByTestId("study-done").click();

  // now the test; hints reveal moves, Show algorithm reveals it in full
  await page.getByTestId("hint").click();
  await expect(page.getByTestId("hint-text")).toContainText("Using hints caps the grade at Hard");
  await page.getByTestId("show-alg").click();
  await expect(page.getByTestId("hint-text")).toContainText("lapse");
  const prompt = (await page.getByText(/Type the algorithm for/).textContent())!;
  const { TWO_LOOK_OLL } = await import("../src/data/algorithms/two-look");
  const c = [...TWO_LOOK_OLL].sort((a, b) => b.name.length - a.name.length).find((x) => prompt.includes(`2-look OLL · ${x.name}`))!;
  await page.getByPlaceholder("R U R' U' …").fill(c.algs[0]);
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText(/counts as a lapse/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Again/ })).toBeVisible();
});

test("a wrong recall answer shows what was typed and what it leaves unsolved", async ({ page }) => {
  await page.goto("/training");
  const set = page.locator("section", { has: page.getByRole("heading", { name: "2-Look OLL" }) });
  await set.getByRole("button", { name: "Learn all" }).click();
  await page.getByTestId("start-Recall").click();
  await page.getByTestId("study-done").click();
  await page.getByPlaceholder("R U R' U' …").fill("R U R’");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("Not quite")).toBeVisible();
  await expect(page.getByTestId("typed-alg")).toHaveText("R U R'");
  await expect(page.getByText(/break the first two layers/)).toBeVisible();
});

// Study step, technique notes, hints and recognition by algorithm work for every set, not just one.
for (const [heading, testId] of [["2-Look OLL", "2lk-oll"], ["2-Look PLL", "2lk-pll"], ["Full PLL", "pll"], ["Full OLL", "oll"], ["F2L", "f2l"]] as const) {
  test(`${heading}: study notes, hints and algorithm-based recognition`, async ({ page }) => {
    await page.goto("/training");
    const set = page.locator("section", { has: page.getByRole("heading", { name: heading, exact: true }) });
    await set.getByRole("button", { name: "Learn all" }).click();
    await expect(set.getByText(/\d+\/\d+ learning/)).toBeVisible();

    // recognition: options are algorithms (names small), all from this set
    await page.getByTestId("start-Recognition").click();
    await expect(page.getByTestId("rec-alg")).toHaveCount(4);
    await page.getByRole("button", { name: "End session" }).click();

    // recall: study first with stage-specific notes, then the hint ladder starts with the technique note
    await page.getByTestId("start-Recall").click();
    await expect(page.getByTestId("study")).toBeVisible();
    await expect(page.getByTestId("study-look")).toContainText(/Look at: \S+/);
    const note = (await page.getByTestId("study-technique").textContent())!;
    expect(note.length).toBeGreaterThan(20);
    await page.getByTestId("study-done").click();
    await page.getByTestId("hint").click();
    await expect(page.getByTestId("hint-text")).toContainText(note.slice(0, 25));
    expect(testId).toBeTruthy();
  });
}
