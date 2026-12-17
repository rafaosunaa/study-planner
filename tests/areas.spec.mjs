import { test, expect } from "@playwright/test";
test("área editable, papelera, recuperación y cambios entre pestañas", async ({
  page: p,
  context,
}) => {
  const button = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const save = async () => {
    await button("Guardar");
    await expect(p.locator("dialog")).toHaveCount(0);
  };
  const messages = [];
  p.on("dialog", (d) => {
    messages.push(d.message());
    d.accept();
  });
  await p.goto("./");
  await button("Universidad");
  await button("Editar área");
  await p.locator("[name=name]").fill("Archivo");
  await p.locator("[name=order]").fill("2");
  await p.locator("[name=status]").selectOption("Archivada");
  await save();
  await p.reload();
  await expect(p.getByText("Hoy").first()).toBeVisible();
  await expect(p.getByText("Archivo")).toHaveCount(0);
  await button("Configuración");
  const edit = () =>
    p
      .locator("article")
      .filter({ hasText: "Archivo" })
      .getByText("Editar")
      .click();
  await edit();
  await button("Mover a papelera");
  await expect(p.locator("article").filter({hasText:"Papelera"})).toBeVisible();
  await edit();
  await save();
  await expect(p.locator("aside").getByText("Archivo")).toBeVisible();
  await button("Hoy");await button("Reorganizar");
  await button("Calcular propuesta");
  const page = await context.newPage();
  await page.goto("./");
  await page.getByText("Configuración").click();
  await page.getByText("Modo oscuro").click();
  await expect(page.locator(".dark")).toBeVisible();
  await button("Aplicar plan");
  await expect.poll(() => messages.join(" ")).toContain("Otra pestaña");
});


