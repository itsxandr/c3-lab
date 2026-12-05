import { expect, test, type Page } from "@playwright/test";

const SIZES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 }, // iPad portrait
  "tablet-landscape": { width: 1180, height: 820 },
  desktop: { width: 1440, height: 900 },
} as const;
const ROUTES = ["/", "/timer", "/learn", "/algorithms", "/cube-lab", "/training", "/progress", "/settings", "/account", "/onboarding"];

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [name, size] of Object.entries(SIZES)) {
  test.describe(`layout: ${name}`, () => {
    test.use({ viewport: size });

    test("every page fits the screen with no sideways scrolling", async ({ page }) => {
      for (const r of ROUTES) {
        await page.goto(r);
        await page.waitForLoadState("networkidle");
        expect(await overflow(page), `${r} overflows at ${name}`).toBeLessThanOrEqual(1);
      }
    });

    test("uses the navigation built for this screen", async ({ page }) => {
      await page.goto("/");
      const phone = page.getByRole("navigation", { name: "Main (phone)" });
      const rail = page.getByRole("navigation", { name: "Main (tablet)" });
      const side = page.getByRole("navigation", { name: "Main", exact: true });
      await expect(phone).toBeVisible({ visible: name === "phone" });
      await expect(rail).toBeVisible({ visible: name.startsWith("tablet") && size.width < 1280 });
      await expect(side).toBeVisible({ visible: name === "desktop" });
    });
  });
}

test.describe("phone", () => {
  test.use({ viewport: SIZES.phone });
  test("bottom bar reaches every page through More", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name: "3D Lab" }).click();
    await expect(page).toHaveURL(/cube-lab/);
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name: "Progress" }).click();
    await expect(page).toHaveURL(/progress/);
  });
});

test("PLL cases show swap arrows (2-look and full), OLL cases do not", async ({ page }) => {
  await page.goto("/algorithms");
  await page.getByTestId("set-pll").click();
  const cards = page.getByTestId("alg-card");
  await expect(cards.first().getByTestId("pll-arrows")).toBeAttached();
  await expect(cards.first().locator("g[data-kind]").first()).toBeAttached({ timeout: 10_000 });
  await page.getByTestId("set-2lk-pll").click();
  await expect(page.getByTestId("alg-card").first().locator("g[data-kind]").first()).toBeAttached({ timeout: 10_000 });
  await page.getByTestId("set-oll").click();
  await expect(page.getByTestId("alg-card").first().getByTestId("pll-arrows")).toHaveCount(0);
});
