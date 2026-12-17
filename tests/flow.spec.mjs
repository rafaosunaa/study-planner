import { test, expect } from "@playwright/test";
test("agenda, persistencia, copia y móvil", async ({ page: p, context }) => {
  const errors = [];
  p.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("dialog", (d) => d.accept());
  const button = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .first()
      .click({ timeout: 5000 });
  const fill = (name, v) =>
    p
      .locator('dialog [name="' + name + '"]')
      .first()
      .fill(v);
  const save = async () => {
    await button("Guardar");
    await expect(p.locator("dialog")).toHaveCount(0);
  };
  await p.goto("./");
  await button("Nueva área");
  await fill("name", "Ciencias");
  await save();
  await button("Ciencias");
  await button("Añadir objetivo");
  await fill("name", "Biología celular");
  await fill("total", "120");
  await save();
  await button("Disponibilidad");
  for (const d of ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]) {
    await fill(d + "a", "09:00");
    await fill(d + "b", "16:00");
  }
  await save();
  await button("Reorganizar");
  await fill("n", "2");
  await button("Calcular propuesta");
  await button("Aplicar plan");
  await expect(p.getByText("60 páginas").first()).toBeVisible();
  await button("Biología celular");
  await fill("q", "30");
  await fill("m", "150");
  await button("Registrar progreso");
  await expect(p.locator("dialog")).toHaveCount(0);
  await p.reload();
  await button("Biblioteca");
  await expect(p.getByText(/30 \/ 120/)).toBeVisible();
  await button("Reorganizar");
  await fill("n", "2");
  await button("Calcular propuesta");
  await expect(p.locator("dialog").getByText(/45 uds/)).toHaveCount(2);
  await button("Cerrar");
  await button("Configuración");
  const file = p.waitForEvent("download");
  await button("Exportar copia JSON");
  const backup = await (await file).path();
  await button("Añadir demo ficticia");
  await button("Hoy");
  await expect(p.getByText("Test de biología")).toBeVisible();
  await button("Ocultar mensaje");
  await p.screenshot({ path: "test-results/desktop.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "test-results/mobile.png", fullPage: true });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await p.setViewportSize({ width: 1280, height: 800 });
  await button("Configuración");
  await p.locator("input[type=file]").setInputFiles(backup);
  await expect(p.getByText("Demo · Ciencias")).toHaveCount(0);
  await button("Modo oscuro");
  await expect(p.locator(".dark")).toBeVisible();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await expect(p.locator(".dark")).toBeVisible();
  expect(errors).toEqual([]);
});
test("importación duplicada y cancelación", async ({ page: p }) => {
  await p.goto("./");
  const alerts = [];
  p.on("dialog", (d) => {
    alerts.push(d.message());
    d.accept();
  });
  for (let i = 0; i < 2; i++) {
    await p.getByText("Importar", { exact: true }).click();
    await p.locator("textarea").fill("Historia,12,páginas,12");
    await p.getByText("Revisar altas").click();
    if (i === 0) await expect(p.locator("dialog")).toHaveCount(0);
  }
  await expect.poll(() => alerts.length).toBe(2);
  expect(alerts[1]).toContain("1 duplicados");
  await p.keyboard.press("Escape");
  await p.getByText("Biblioteca", { exact: true }).click();
  await expect(p.getByText("Historia", { exact: true })).toHaveCount(1);
});
