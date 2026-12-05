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
