import { expect, test } from "@playwright/test";

// These run without Supabase keys, so they cover the "accounts off" path: the app must stay fully usable.
test("account page explains when sign-in is not configured, and the app still works", async ({ page }) => {
  await page.goto("/account");
  if (await page.getByTestId("auth-form").count()) {
    // keys present: the form must render with the sign-up toggle
    await page.getByTestId("to-signup").click();
    await expect(page.getByTestId("auth-submit")).toHaveText("Create account");
  } else {
    await expect(page.getByTestId("accounts-off")).toBeVisible();
  }
  await page.goto("/timer");
  await expect(page.getByTestId("timer-pad")).toBeVisible();
});
