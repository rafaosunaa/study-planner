import { test, expect } from "@playwright/test";
test.setTimeout(150000);
test("agenda, persistencia, copia y móvil", async ({ page: p, context }) => {
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  const button = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click({ timeout: 8000 });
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
  await button("Nuevo");
  await button("Nuevo objetivo");
  await p.locator("[name=kind]").selectOption("Otro");
  await fill("subject", "Biología celular");
  await button("Continuar");
  await fill("total", "120");
  await fill("unit", "páginas");
  await fill("rate", "10");
  await button("Revisar plan");
  await button("Guardar sin redistribuir");
  await button("Hoy");
  await button("Mi horario");
  for (const d of ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]) {
    await p.getByLabel(d + " inicio 1").fill("09:00");
    await p.getByLabel(d + " fin 1").fill("17:00");
  }
  await save();
  await button("Actualizar plan");
  await fill("n", "2");
  await button("Aplicar plan");
  await expect(p.getByText(/páginas 1–60/).first()).toBeVisible();
  await button("Empezar");
  await button("Arranque de 10 min");
  await button("Pausar");
  await button("Continuar");
  await button("Terminar");
  await button("Cerrar");
  await button("Retomar");
  await expect(p.getByRole("button", { name: "Continuar" })).toBeVisible();
  await button("Terminar");
  await fill("note", "Revisar el núcleo");
  await p.getByLabel("Crear ficha de repaso").check();
  await fill("question", "¿Qué almacena el núcleo?");
  await fill("answer", "ADN");
  await fill("q", "30");
  await fill("m", "150");
  await button("Registrar progreso");
  await expect(p.locator("dialog")).toHaveCount(0);
  await p.reload();
  await p.locator(".recall-link").click();
  await button("Ver respuesta");
  await expect(p.locator("dialog")).toContainText("ADN");
  await button("Bien");
  await button("Guardar ronda (1)");
  await expect(p.locator(".recall-link")).toContainText("Al día");
  await p.locator(".journal summary").click();
  await expect(p.locator(".history")).toContainText("Revisar el núcleo");
  await button("Mis objetivos");
  await expect(p.getByText(/30 \/ 120/)).toBeVisible();
  await button("Actualizar plan");
  await fill("n", "2");
  await expect(p.locator("dialog").getByText(/45 uds/)).toHaveCount(2);
  await button("Cerrar");
  await button("Configuración");
  const file = p.waitForEvent("download");
  await button("Exportar copia JSON");
  const backup = await (await file).path();
  await button("Añadir demo ficticia");
  await button("Hoy");
  await expect(p.getByText("Test de biología").first()).toBeVisible();
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: "test-results/desktop.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "test-results/mobile.png", fullPage: false });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await button("Calendario");
  await p.getByLabel("Vista", { exact: true }).selectOption("31");
  expect(await p.locator(".month button").count()).toBeGreaterThan(27);
  await button("Ajustes");
  await p.locator("input[type=file]").setInputFiles(backup);
  await button("Confirmar");
  await expect(p.getByText("Demo · Ciencias")).toHaveCount(0);
  await p.getByLabel("Tema", { exact: true }).selectOption("Oscuro");
  await expect(p.locator(".dark")).toBeVisible();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await expect(p.locator(".dark")).toBeVisible();
  expect(errors).toEqual([]);
});
test("importación duplicada y cancelación", async ({ page: p }) => {
  await p.goto("./");
  const button = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await button("Mis objetivos");
  for (let i = 0; i < 2; i++) {
    await button("Importar");
    await p.locator("textarea").fill("Historia,12,páginas,12");
    await button("Revisar altas");
    if (i === 0) {
      await button("Confirmar");
      await expect(p.locator("dialog")).toHaveCount(0);
    }
  }
  await expect(p.getByText(/1 duplicados/)).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(
    p.locator("article").getByText("Historia", { exact: true }),
  ).toHaveCount(1);
});

test("el icono y el nombre de la aplicación vuelven a Hoy", async ({
  page,
}) => {
  await page.goto("./");
  const brand = page.getByRole("button", { name: "Study Planner, ir a Hoy" });
  const title = page.locator("main header h1");
  await page.getByRole("button", { name: "Universidad", exact: true }).click();
  await brand.locator("svg").click();
  await expect(title).toHaveText("Hoy");
  await page.getByRole("button", { name: "Calendario", exact: true }).click();
  await expect(page.getByLabel("Área", { exact: true })).toHaveValue("");
  await page.locator("main input[type=date]").fill("2028-01-15");
  await brand.click();
  await expect(title).toHaveText("Hoy");
  await page.getByRole("button", { name: "Calendario", exact: true }).click();
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Europe/Madrid",
  });
  await expect(page.locator("main input[type=date]")).toHaveValue(today);
});
