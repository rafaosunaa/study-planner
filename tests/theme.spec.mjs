import { test, expect } from "@playwright/test";
test.use({ serviceWorkers: "block", colorScheme: "light" });
test("tema desde el primer fotograma y acceso rápido", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Activar modo oscuro" }).click();
  await expect(page.locator(".app.dark")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  let release;
  const pause = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/assets/index-*.js", async (route) => {
    await pause;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  try {
    await expect(page.locator(".welcome")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect
      .poll(() =>
        page
          .locator(".loading-track")
          .evaluate((el) => getComputedStyle(el, "::after").animationName),
      )
      .toBe("none");
    await page.screenshot({ path: "test-results/inicio.png" });
  } finally {
    release();
  }
  await expect(page.locator(".app.dark")).toBeVisible();
  await page.getByRole("button", { name: "Activar modo claro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator(".app")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
  await page.getByRole("button", { name: "Ajustes" }).click();
  await page.getByLabel("Tema", { exact: true }).selectOption("Sistema");
  await expect(page.locator(".app.dark")).toBeVisible();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
});
