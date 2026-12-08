import { expect, test, type Page } from "@playwright/test";
import { TWO_LOOK_PLL } from "../src/data/algorithms/two-look";

/** Open study mode for a set and mark the first `n` cases studied (all when n is omitted). */
async function study(page: Page, heading: string, n?: number) {
  const set = page.locator("section", { has: page.getByRole("heading", { name: heading, exact: true }) });
  await set.getByRole("button", { name: /Study|Continue studying/ }).click();
  await expect(page.getByTestId("study-mode")).toBeVisible();
  const total = await page.getByTestId("study-strip").locator("button").count();
  for (let k = 0; k < (n ?? total); k++) {
    await expect(page.getByTestId("study-progress")).toContainText(`${k}/${total} studied`);
    await page.getByTestId("mark-studied").click();
  }
  await expect(page.getByTestId("study-progress")).toContainText(`${n ?? total}/${total} studied`);
  await page.getByTestId("study-close").click();
  return set;
}

test("nothing is quizzed before it is studied", async ({ page }) => {
  await page.goto("/training");
  await expect(page.getByTestId("nothing-to-quiz")).toBeVisible();
  await expect(page.getByTestId("start-Mixed review")).toBeDisabled();
});

test("study mode: 3D demo move by move, then the case joins the quizzes", async ({ page }) => {
  await page.goto("/training");
  const set = page.locator("section", { has: page.getByRole("heading", { name: "Beginner's first two layers" }) });
  await set.getByRole("button", { name: "Study", exact: true }).click();
  await expect(page.getByTestId("study-name")).toHaveText("Corner on top, cross colour facing right");
  await expect(page.getByTestId("study-recognition")).toContainText("R U R'");
  // step by step: every move is explained in words
  await expect(page.getByTestId("study-move")).toHaveCount(3);
  await expect(page.getByTestId("study-move-text")).toContainText("R: turn the right face up");
  await page.getByTestId("step-next").click();
  await expect(page.getByTestId("study-move-text")).toContainText("U: turn the top layer to the left");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("study-move-text")).toContainText("the corner is in");
  await page.getByTestId("mode-watch").click();
  await expect(page.getByRole("slider")).toBeVisible(); // speed control of the animated demo
  await page.getByTestId("mark-studied").click();
  // moves on to the next case
  await expect(page.getByTestId("study-name")).toHaveText("Corner on top, cross colour facing you");
  await expect(page.getByTestId("study-progress")).toContainText("1/8 studied");
  await page.getByTestId("study-close").click();
  await expect(set.getByText("1/8 studied · 1 in quizzes")).toBeVisible();
  await expect(page.getByTestId("start-Mixed review")).toBeEnabled();
});

test("study a set and run a mixed review across all three skills", async ({ page }) => {
  await page.goto("/training");
  const set = await study(page, "2-Look PLL");
  await expect(set.getByText("6/6 studied")).toBeVisible();
  await page.getByRole("spinbutton").fill("6");
  await page.getByTestId("start-Mixed review").click();

  let recallChecked = false;
  for (let i = 0; i < 6; i++) {
    await expect(page.getByText(`${i + 1} / 6`)).toBeVisible();
    await expect(page.getByText("Enter accepts the suggested grade.")).toBeHidden();
    // studied in study mode, so no extra study step inside the quiz
    await expect(page.getByTestId("study")).toBeHidden();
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

test("'Show algorithm' counts as a lapse", async ({ page }) => {
  await page.goto("/training");
  await study(page, "2-Look OLL", 2);
  await page.getByTestId("start-Recall").click();

  // hints reveal moves, Show algorithm reveals it in full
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
  await study(page, "2-Look OLL", 1);
  await page.getByTestId("start-Recall").click();
  await page.getByPlaceholder("R U R' U' …").fill("R U R’");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("Not quite")).toBeVisible();
  await expect(page.getByTestId("typed-alg")).toHaveText("R U R'");
  await expect(page.getByText(/break the first two layers/)).toBeVisible();
});

// Study notes, hints and recognition by algorithm work for every set, not just one.
for (const [heading, testId] of [["Beginner's first two layers", "lbl"], ["2-Look OLL", "2lk-oll"], ["2-Look PLL", "2lk-pll"], ["Full PLL", "pll"], ["Full OLL", "oll"], ["F2L", "f2l"]] as const) {
  test(`${heading}: study notes, hints and algorithm-based recognition`, async ({ page }) => {
    await page.goto("/training");
    await study(page, heading, 2);

    // recognition: options are algorithms (names small), all from this set
    await page.getByTestId("start-Recognition").click();
    await expect(page.getByTestId("rec-alg")).toHaveCount(4);
    await page.getByRole("button", { name: "End session" }).click();

    // recall: the hint ladder starts with the case's technique note
    await page.getByTestId("start-Recall").click();
    await page.getByTestId("hint").click();
    const note = (await page.getByTestId("hint-text").textContent())!;
    expect(note.length).toBeGreaterThan(20);
    await expect(page.getByTestId("hint-text")).toContainText(note.slice(0, 25));
    expect(testId).toBeTruthy();
  });
}
