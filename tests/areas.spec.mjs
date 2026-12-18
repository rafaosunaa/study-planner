import { test, expect } from "@playwright/test";
test.setTimeout(120000);
test("área editable, papelera, recuperación y cambios entre pestañas", async ({
  page: p,
  context,
}) => {
  const button = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const save = async () => {
    await button("Guardar");
    await expect(p.locator("dialog")).toHaveCount(0);
  };
  await p.goto("./");
  await button("Universidad");
  await button("Editar área");
  await p.locator("[name=name]").fill("Archivo");
  await p.locator("[name=order]").fill("2");
  await p.locator("[name=status]").selectOption("Archivada");
  await save();
  await p.reload();
  await expect(p.locator("h1").first()).toBeVisible();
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
  await button("Confirmar");
  await expect(
    p.locator("article").filter({ hasText: "Papelera" }),
  ).toBeVisible();
  await edit();
  await save();
  await expect(p.locator("aside").getByText("Archivo")).toBeVisible();
  await button("Hoy");
  await button("Actualizar plan");
  const page = await context.newPage();
  await page.goto("./");
  await page.getByText("Configuración").click();
  await page.getByLabel("Tema", { exact: true }).selectOption("Oscuro");
  await expect(page.locator(".dark")).toBeVisible();
  await button("Aplicar plan");
  await expect(p.getByRole("alert")).toContainText("Otra pestaña");
});
