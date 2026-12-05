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

test("Algorithms: full sets are listed and open in the 3D Lab", async ({ page }) => {
  await page.goto("/algorithms");
  await expect(page.getByTestId("set-oll")).toContainText("57");
  await expect(page.getByTestId("set-f2l")).toContainText("41");
  await page.getByTestId("set-oll").click();
  await expect(page.getByTestId("alg-card")).toHaveCount(57);
  await page.getByLabel("Search algorithms").fill("OLL 21");
  await page.getByTestId("alg-card").first().click();
  await expect(page).toHaveURL(/cube-lab\?case=oll-21/);
  await expect(page.getByTestId("move").first()).toBeVisible();
});

test("3D Lab: bottom colour switch keeps working and persists", async ({ page }) => {
  await page.goto("/cube-lab?case=pll-t");
  await expect(page.getByTestId("move").first()).toBeVisible();
  await expect(page.getByTestId("bottom-white")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("bottom-yellow").click();
  await expect(page.getByTestId("bottom-yellow")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Step forward" }).click();
  await expect(page.getByTestId("step-counter")).toContainText("1 /");
  await page.reload();
  await expect(page.getByTestId("bottom-yellow")).toHaveAttribute("aria-pressed", "true");
  await page.goto("/settings");
  await page.getByTestId("bottom-white").click();
  await expect(page.getByTestId("bottom-white")).toHaveAttribute("aria-pressed", "true");
});

test("3D Lab: shows which faces to look at and resets the camera", async ({ page }) => {
  await page.goto("/cube-lab?case=f2l-3");
  await expect(page.getByTestId("view-guide")).toContainText("Front-right slot");
  await expect(page.getByTestId("face-U")).toContainText("yellow"); // white on the bottom by default
  await expect(page.getByTestId("face-F")).toContainText("blue");
  await page.getByTestId("bottom-yellow").click();
  await expect(page.getByTestId("face-U")).toContainText("white");
  await expect(page.getByTestId("face-F")).toContainText("green");
  await page.getByLabel("Case").selectOption("pll-t");
  await expect(page.getByTestId("view-guide")).toContainText("Top layer");
  await expect(page.getByTestId("reset-view")).toBeVisible();
  await page.getByTestId("reset-view").click();
});
