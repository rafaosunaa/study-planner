import { test, expect } from "@playwright/test";

test("Recupera una portada obsoleta sin perder preferencias", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Activar modo oscuro" }).click();
  await expect(page.locator(".app.dark")).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const key = (await caches.keys()).find((k) =>
      k.startsWith("study-planner-"),
    );
    if (!key) throw Error("Falta caché de estudio");
    const cache = await caches.open(key);
    await cache.put(
      location.href,
      new Response("<p>Versión obsoleta</p>", {
        headers: { "Content-Type": "text/html" },
      }),
    );
  });
  await page.reload();
  await expect(page.locator(".app.dark")).toBeVisible();
});

test.describe("Fallos de inicio", () => {
  test.use({ serviceWorkers: "block" });
  test("Si falla el módulo hay una salida y se puede reintentar", async ({
    page,
  }) => {
    await page.route("**/assets/index-*.js", (r) => r.abort(), { times: 1 });
    await page.goto("./");
    await page
      .getByRole("link", { name: /sin borrar/ })
      .click({ timeout: 6000 });
    await expect(page.locator(".app")).toBeVisible();
  });
  test("Almacenamiento denegado sin abrir una agenda vacía", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, "indexedDB", {
        get() {
          throw new DOMException("Bloqueado", "SecurityError");
        },
      }),
    );
    await page.goto("./");
    await expect(page.getByRole("alert")).toContainText("guardar datos");
    await expect(page.locator(".app")).toHaveCount(0);
  });
  test("Si la base local no responde se ofrece recuperación", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        const req = Object.create(IDBOpenDBRequest.prototype);
        req.addEventListener = () => {};
        return req;
      };
    });
    await page.clock.install();
    await page.goto("./");
    await page.clock.fastForward(13000);
    await expect(page.getByRole("alert")).toContainText("agenda local");
  });
});
