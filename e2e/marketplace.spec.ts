import { expect, test } from "@playwright/test";

test.describe("InfluNex E2E Marketplace & SEO Verification", () => {
  test("renders the Turkish homepage around creator earnings and brand price", async ({
    page,
  }) => {
    await page.goto("/tr");
    await expect(page.locator("h1")).toContainText(
      "İyi bir iş birliği, doğru buluşmayla başlar."
    );
    await expect(page.getByText("Kazancın %85'i Üreticide Kalır")).toBeVisible();
    await expect(page.getByText("%15 Platform")).toHaveCount(0);
    const canonical = await page
      .locator('link[rel="canonical"]')
      .getAttribute("href");
    expect(canonical).toContain("/tr");
  });

  test("renders the Adana automotive page from real profiles only", async ({
    page,
  }) => {
    await page.goto("/tr/influencer/adana/otomotiv");
    await expect(page.locator("h1")).toContainText(
      "Adana Otomotiv Influencer ve İçerik Üreticileri"
    );
    await expect(page.getByText("Emre Toros")).toHaveCount(0);
  });
});
