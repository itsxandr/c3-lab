import { expect, test } from "@playwright/test";

test("3D Lab: step through notation, shortcuts, custom alg", async ({ page }) => {
  await page.goto("/cube-lab?case=pll-t");
  const counter = page.getByTestId("step-counter");
  await expect(counter).toContainText("0 /");
  await expect(page.getByTestId("move").first()).toBeVisible();
  await page.getByRole("button", { name: "Step forward" }).click();
  await expect(counter).toContainText("1 /");
  await page.keyboard.press("ArrowRight");
  await expect(counter).toContainText("2 /");
  await page.keyboard.press("ArrowLeft");
  await expect(counter).toContainText("1 /");
  await page.getByTestId("move").nth(4).click();
  await expect(counter).toContainText("5 /");
  await page.keyboard.press("End");
  const total = await page.getByTestId("move").count();
  await expect(counter).toContainText(`${total} / ${total}`);

  await page.getByLabel("Case").selectOption("custom");
  await page.getByLabel("Algorithm").fill("R U R' U'");
  await expect(page.getByTestId("move")).toHaveCount(4);
  await page.getByLabel("Algorithm").fill("R U (");
  await expect(page.getByText(/Invalid notation/)).toBeVisible();
});
