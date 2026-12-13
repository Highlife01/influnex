import { expect, test } from "@playwright/test";

test.describe("InfluNex Unified Multilingual Discovery, Detail & Auth Flows", () => {
  test("renders Turkish canonical homepage with dual-role CTAs and AI search", async ({
    page,
  }) => {
    await page.goto("/tr");
    await expect(page.locator("h1")).toContainText(
      "İyi bir iş birliği, doğru buluşmayla başlar."
    );
    await expect(
      page.getByRole("link", { name: /Üreticisi Bul/i }).first()
    ).toHaveAttribute("href", "/tr/influencer");
    await expect(
      page.getByRole("link", { name: /Ücretsiz Profilini Oluştur/i }).first()
    ).toHaveAttribute("href", "/tr/kayit?role=CREATOR");
  });

  test("preserves English locale links across navigation on /en", async ({
    page,
  }) => {
    await page.goto("/en");
    await expect(page.locator("h1")).toContainText(
      "Where brands and content creators connect."
    );
    // The header link is collapsed on mobile, so assert on the destination rather than the label.
    await expect(page.locator('a[href="/en/creators"]').first()).toBeAttached();
    await expect(page.locator('a[href="/tr/influencer"]')).toHaveCount(0);
  });

  test("renders a real creator profile with its package pricing", async ({
    page,
  }) => {
    // Profiles come from Firestore only, so this needs a server with database access.
    test.skip(
      !process.env.E2E_LIVE_DATA,
      "Set E2E_LIVE_DATA=1 when the server under test can read Firestore."
    );
    await page.goto("/tr/influencer/guldkoc");
    await expect(page.locator("h1")).toContainText("Gül Koç");
    await expect(
      page.getByRole("heading", { name: "Hizmet Paketleri ve Fiyatlar" })
    ).toBeVisible();
    await expect(page.getByText("Paket Fiyatı").first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: "İş Birliği Başlat" }).first()
    ).toBeVisible();
  });

  test("does not serve bundled sample profiles as live pages", async ({
    request,
  }) => {
    const res = await request.get("/tr/influencer/mert-demir-tech");
    expect(res.status()).toBe(404);
  });

  test("serves crawlable robots.txt and sitemap.xml for Googlebot", async ({
    request,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Allow: /");
    expect(robotsText).toContain("Sitemap: https://www.influnex.com.tr/sitemap.xml");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("<sitemapindex");
  });
});
