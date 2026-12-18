import { test, expect } from "@playwright/test";
test.setTimeout(120000);
test("PDF y páginas de estudio", async ({ page: p }) => {
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click({ timeout: 10000 });
  const fill = (name, v) => p.locator('dialog [name="' + name + '"]').fill(v);
  const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  await p.goto("./");
  await click("Mi horario");
  for (const d of ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]) {
    await p.getByLabel(d + " inicio 1").fill("09:00");
    await p.getByLabel(d + " fin 1").fill("17:00");
  }
  await click("Guardar");
  await click("Universidad");
  await click("Nueva asignatura");
  await fill("name", "Cálculo");
  await click("Crear asignatura");
  await expect(p.locator(".courseTitle")).toContainText("Cálculo");
  await click("Añadir material");

  let data = "%PDF-1.4\n",
    offsets = [];
  for (const body of [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>",
    ...Array(3).fill("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 500] >>"),
  ]) {
    offsets.push(data.length);
    data += offsets.length + " 0 obj\n" + body + "\nendobj\n";
  }
  const start = data.length;
  data +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("") +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    start +
    "\n%%EOF\n";
  await p.locator("input[type=file]").setInputFiles({
    name: "Temario.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(data),
  });
  await click("Guardar material");
  await click("Leer PDF");
  await click("Siguiente");
  await expect(p.getByLabel("Página actual")).toHaveValue("2");
  await expect(p.locator("canvas")).toHaveAttribute("height", "1250");
  await click("Cerrar lector");
  await click("Añadir examen");
  await fill("name", "Examen");
  await fill("date", date);
  await p.locator(".picklist label").first().click();
  await click("Guardar examen");
  await click("Preparar examen");
  await p.locator(".picklist label").first().click();
  await expect(p.getByLabel("Última página")).toHaveValue("3");
  await p.getByLabel("Primera página").fill("2");
  await p.getByLabel("páginas por hora").fill("4");
  await click("Revisar plan");
  await click("Volver");
  await expect(p.getByLabel("Primera página")).toHaveValue("2");
  await click("Revisar plan");
  await click("Aplicar plan");
  await expect(p.locator(".exam-status")).toContainText("0 de 2 páginas");
  await click("Hoy");
  await click("Empezar");
  await p.locator(".focus .read").click();
  await expect(p.getByLabel("Página actual")).toHaveValue("2");
  await p.keyboard.press("Escape");
  await expect(p.locator(".focus")).toBeVisible();
  await click("Cerrar");
  await click("Registrar");
  await fill("page", "2");
  await click("Registrar progreso");
  await p.locator(".exam-entry").first().click();
  await expect(p.locator(".exam-status")).toContainText("50 % del trabajo");
});
