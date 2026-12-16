import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function assertNoCriticalAxeViolations(page: Page, routeLabel: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const severe = results.violations.filter(
    (violation) =>
      violation.impact === "critical" || violation.impact === "serious",
  );

  expect(
    severe,
    `Axe critical/serious violations on ${routeLabel}: ${JSON.stringify(severe, null, 2)}`,
  ).toEqual([]);
}

test.describe("ArgusSiteSentinel E2E & Accessibility", () => {
  test("unauthenticated landing page, public legal & auth routes render accessibly and handle 404s", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", {
        name: "Monitor every endpoint. Catch outages before your users do.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Create Client Account/i }).first(),
    ).toHaveAttribute("href", "/register");
    await expect(
      page.getByRole("link", { name: /Sign In/i }).first(),
    ).toHaveAttribute("href", "/login");
    await page.getByRole("tab", { name: "Public Status" }).click();
    await expect(page.getByText("All Systems Operational")).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/");

    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: "Sign in to your account" }),
    ).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/login");

    await page.goto("/register");
    await expect(
      page.getByRole("heading", { name: "Create Client Account" }),
    ).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/register");

    await page.goto("/privacy");
    await expect(
      page.getByRole("heading", { name: "Privacy Policy" }),
    ).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/privacy");

    await page.goto("/terms");
    await expect(
      page.getByRole("heading", { name: "Terms of Service" }),
    ).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/terms");

    const notFoundResponse = await page.goto("/definitely-not-found-e2e");
    expect(notFoundResponse?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Page Not Found" }),
    ).toBeVisible();

    await page.goto("/forgot-password");
    await expect(
      page.getByRole("heading", { name: "Reset your password" }),
    ).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/forgot-password");

    await page.goto("/status/e2e-demo-project");
    await expect(
      page.getByRole("heading", { name: "Page Not Found" }),
    ).toBeVisible();
    await expect(
      page.locator('meta[name="robots"][content*="noindex"]').first(),
    ).toBeAttached();

    await page.goto("/status/public-demo");
    await expect(
      page.getByRole("heading", { name: "Public Demo Service Status" }),
    ).toBeVisible();
    await expect(page.getByText("Public Web Gateway")).toBeVisible();
    await expect(page.getByText("internal-secret-should-not-leak")).toHaveCount(
      0,
    );
    await assertNoCriticalAxeViolations(page, "/status/public-demo");
  });

  test("client login, role isolation, monitor CRUD, manual check, and 404 monitor", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("client@argus-e2e.test");
    await page.getByLabel("Password", { exact: true }).fill("ClientPass123!");
    await page.getByRole("button", { name: "Sign In" }).click();

    await page.waitForURL("**/dashboard");
    await expect(
      page.getByRole("heading", { name: "Dashboard Overview" }),
    ).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/dashboard");

    // Authenticated client visiting / redirects to /dashboard
    await page.goto("/");
    await page.waitForURL("**/dashboard");

    // Role isolation: client cannot access admin page or admin APIs
    await page.goto("/admin");
    await page.waitForURL("**/dashboard");
    const adminApiResponse = await page.request.get("/api/admin/users");
    expect([401, 403]).toContain(adminApiResponse.status());

    // Create monitor
    await page.goto("/monitors/new");
    await page
      .locator("select")
      .first()
      .selectOption({ label: "E2E Demo Project" });
    await page
      .getByPlaceholder("e.g. Production Website")
      .fill("E2E Example Monitor");
    await page.getByPlaceholder("https://example.com").fill("https://1.1.1.1");
    await page.getByRole("button", { name: /Create Monitor/i }).click();

    await page.waitForURL(/\/projects\/[a-f0-9]{24}$/);
    await page
      .getByRole("link", { name: /E2E Example Monitor/i })
      .first()
      .click();
    await page.waitForURL(/\/monitors\/[a-f0-9]{24}$/);
    await expect(
      page.getByRole("heading", { name: "E2E Example Monitor" }),
    ).toBeVisible();

    // Run manual check
    await page.getByRole("button", { name: "Check Now" }).click();
    await expect(page.getByText(/Check (succeeded|failed):/i)).toBeVisible({
      timeout: 20_000,
    });

    // Edit monitor
    await page.getByRole("link", { name: /Edit Monitor/i }).click();
    await page.waitForURL(/\/monitors\/[a-f0-9]{24}\/edit$/);
    await expect(
      page.getByRole("heading", { name: "Edit Monitor" }),
    ).toBeVisible();
    const nameInput = page.getByPlaceholder("Production Website", {
      exact: true,
    });
    await nameInput.fill("E2E Example Monitor Updated");
    await page.getByRole("button", { name: /Save Changes/i }).click();

    await page.waitForURL(/\/monitors\/[a-f0-9]{24}$/);
    await expect(
      page.getByRole("heading", { name: "E2E Example Monitor Updated" }),
    ).toBeVisible();

    // Verify /monitors list accessibility
    await page.goto("/monitors");
    await expect(
      page.getByRole("heading", { name: "All Monitors" }),
    ).toBeVisible();
    await expect(page.getByText("E2E Example Monitor Updated")).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/monitors");

    // Delete monitor via accessible modal
    await page.goto(
      await page
        .getByRole("link", { name: /E2E Example Monitor Updated/i })
        .first()
        .getAttribute("href")
        .then((href) => href ?? "/monitors"),
    );
    await page.getByRole("button", { name: /Delete Monitor/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /Delete Permanently/i }).click();
    await page.waitForURL("**/monitors");

    // Non-existent monitor ID renders Page Not Found with noindex under PPR streaming
    await page.goto("/monitors/000000000000000000000000");
    await expect(
      page.getByRole("heading", { name: "Page Not Found" }),
    ).toBeVisible();
    await expect(
      page.locator('meta[name="robots"][content*="noindex"]').first(),
    ).toBeAttached();
  });

  test("admin login and admin dashboard accessibility", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("admin@argus-e2e.test");
    await page.getByLabel("Password", { exact: true }).fill("AdminPass123!");
    await page.getByRole("button", { name: "Sign In" }).click();

    await page.waitForURL("**/admin");
    await expect(
      page.getByRole("heading", { name: "Platform Overview" }),
    ).toBeVisible();
    await assertNoCriticalAxeViolations(page, "/admin");

    // Authenticated admin visiting / redirects to /admin
    await page.goto("/");
    await page.waitForURL("**/admin");
  });
});
