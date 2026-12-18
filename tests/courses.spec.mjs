import { test, expect } from "@playwright/test";
test.setTimeout(120000);
test("asignatura, temario, examen y recursos compartidos", async ({
  page: p,
}) => {
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click({ timeout: 10000 });
  const fill = (name, v) => p.locator('dialog [name="' + name + '"]').fill(v);
  const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  await p.goto("./");
  await click("Universidad");
  await click("Nueva asignatura");
  await fill("name", "Cálculo");
  await click("Crear asignatura");
  await expect(p.locator(".courseTitle")).toContainText("Cálculo");
  await click("Añadir material");
  await p.locator("input[type=file]").setInputFiles(
    ["Límites.txt", "Derivadas.txt"].map((name) => ({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(name),
    })),
  );
  await click("Guardar material");
  await expect(p.locator(".course article")).toHaveCount(2);
  await click("Añadir examen");
  await fill("name", "Primer parcial");
  await fill("date", date);
  await fill("time", "11:30");
  await p.locator(".picklist label").filter({ hasText: "Límites" }).click();
  await click("Guardar examen");
  await expect(p.locator(".exam")).toContainText("Límites.txt");
  await expect(p.locator(".exam")).not.toContainText("Derivadas.txt");
  await click("Añadir recurso");
  await click("Enlace");
  await fill("name", "Ejercicios de repaso");
  await fill("url", "https://example.org/ejercicios");
  await click("Guardar material");
  await expect(p.locator(".exam")).toContainText("Ejercicios de repaso");
  await p.reload();
  await click("Hoy");
  await p.locator(".exam-entry").first().click();
  await expect(p.locator(".courseTitle")).toContainText("Cálculo");
  const download = p.waitForEvent("download");
  await p.locator(".exam").getByText("Límites.txt").click();
  expect((await download).suggestedFilename()).toBe("Límites.txt");
  await p.screenshot({ path: "test-results/course.png", fullPage: true });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: "test-results/course-mobile.png" });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await click("Preparar examen");
  await p.locator(".picklist label").first().click();
  await p.locator("dialog input[type=number]").fill("90");
  await click("Revisar plan");
  await expect(p.locator("dialog")).toContainText("sin asignar");
  await click("Aplicar plan");
  await expect(p.locator(".part")).toContainText("90 minutos");
  await click("Calendario");
  await p.locator("main input[type=date]").fill(date);
  await expect(p.locator(".exam-entry")).toContainText("Primer parcial");
  await click("Mis objetivos");
  await p
    .getByLabel("Área", { exact: true })
    .selectOption({ label: "Oposiciones" });
  await expect(p.locator(".folders")).not.toContainText("Cálculo");
  await click("Nuevo");
  await click("Nueva tarea");
  await expect(p.locator("dialog [name=total]")).toHaveValue("");
  await expect(p.locator("dialog [name=hour]")).toHaveCount(0);
  await expect(p.locator("dialog [name=priority]")).not.toBeVisible();
});
