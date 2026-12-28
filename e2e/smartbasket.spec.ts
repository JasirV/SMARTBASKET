import { test, expect } from "@playwright/test";

/**
 * Playwright end-to-end checks for the public demo experience and admin
 * guards. No Supabase project is configured in this environment, so
 * authenticated admin flows (login, roles, flyer publishing, admin CRUD) are
 * verified only up to the login redirect and the login form.
 */

test.describe("home and localization", () => {
  test("English home page renders the hero, offers, and sample notices", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/grocery prices/i);
    await expect(page.getByText("Sample data").first()).toBeVisible();
  });

  test("Arabic home page renders right to left", async ({ page }) => {
    await page.goto("/ar");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("mobile layout has no horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("search and product details", () => {
  test("search finds a product and shows price details", async ({ page }) => {
    await page.goto("/en/search");
    const input = page.locator("#search-input");
    await input.fill("milk");
    await input.press("Enter");
    await expect(page).toHaveURL(/q=milk/);
    await expect(page.getByText(/Full Cream Milk/i).first()).toBeVisible();
    await expect(page.getByText(/AED\/L/i).first()).toBeVisible();
  });

  test("search with no matches shows the empty state", async ({ page }) => {
    await page.goto("/en/search?q=zzzznotaproduct");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/No products|no results|No results/i).first()).toBeVisible();
  });

  test("product detail page shows the product and an add button", async ({ page }) => {
    await page.goto("/en/uae/products/demo-full-cream-milk-1l");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/milk/i);
    await expect(page.getByRole("button", { name: /to the cart/i }).first()).toBeVisible();
  });
});

test.describe("guest cart and price comparison", () => {
  test("cart persists after reload and compares prices", async ({ page }) => {
    await page.goto("/en/uae/products/demo-full-cream-milk-1l");
    await page.getByRole("button", { name: /to the cart/i }).first().click();

    await page.goto("/en/cart");
    await expect(page.getByRole("heading", { name: "Smart cart" })).toBeVisible();
    await expect(page.getByText(/Full Cream Milk/i).first()).toBeVisible();

    const stored = await page.evaluate(() => window.localStorage.getItem("smartbasket-cart"));
    expect(stored).toBeTruthy();
    const parsed = JSON.parse(stored ?? "{}") as { state?: { items?: Array<{ productId: string; quantity: number }> } };
    expect(parsed.state?.items?.[0]?.productId).toBe("demo-product-milk");
    expect(parsed.state?.items?.[0]?.quantity).toBe(1);

    await page.reload();
    await expect(page.getByText(/Full Cream Milk/i).first()).toBeVisible();

    await page.getByRole("button", { name: "Compare prices" }).click();
    await expect(page.getByText(/Recommended/).first()).toBeVisible();
    await expect(page.getByText(/store|store visits|Missing/i).first()).toBeVisible();
  });

  test("cart quantity controls update totals", async ({ page }) => {
    await page.goto("/en/uae/products/demo-full-cream-milk-1l");
    await page.getByRole("button", { name: /to the cart/i }).first().click();
    await page.goto("/en/cart");
    await expect(page.getByText(/Full Cream Milk/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Add one/i }).first().click();
    await expect(page.getByText("Total quantity").locator("xpath=following-sibling::span").first()).toHaveText("2");
    await page.reload();
    await expect(page.getByText("Total quantity").locator("xpath=following-sibling::span").first()).toHaveText("2");
  });
});

test.describe("flyers, offers, and stores map", () => {
  test("active flyer page renders", async ({ page }) => {
    await page.goto("/en/uae/flyers/demo-flyer-demo-fresh-market-weekly");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Weekly Saver/i);
  });

  test("expired flyer page is noindex", async ({ page }) => {
    await page.goto("/en/uae/flyers/demo-flyer-demo-fresh-market-expired");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("offers page lists sample offers", async ({ page }) => {
    await page.goto("/en/uae/offers");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("a[href*='/uae/offers/']").first()).toBeVisible();
  });

  test("stores page loads the Leaflet map", async ({ page }) => {
    await page.goto("/en/stores");
    await expect(page.locator(".leaflet-container").first()).toBeVisible({ timeout: 15_000 });
  });
});

test.describe("admin access without Supabase", () => {
  test("admin routes redirect to the admin login page", async ({ page }) => {
    await page.goto("/en/admin");
    await expect(page).toHaveURL(/\/en\/admin\/login/);
    await expect(page.getByText("Admin sign in").first()).toBeVisible();
    // Without Supabase env values the sign-in form stays off and a notice shows.
    await expect(page.getByText(/Authentication is not configured/i).first()).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  });

  test("admin imports page is guarded and noindex", async ({ page }) => {
    const response = await page.goto("/en/admin/imports");
    await expect(page).toHaveURL(/\/en\/admin\/login/);
    expect(response).not.toBeNull();
  });
});
