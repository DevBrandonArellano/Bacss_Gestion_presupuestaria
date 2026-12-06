import { expect, test, type Page } from "@playwright/test";
import { money, todayIso } from "../support/data";
import { loginAs, statCard } from "../support/helpers";

/** Lee el monto de la StatCard "Gastos" (`$1,234.50` → 1234.5). */
async function spentOnDashboard(page: Page): Promise<number> {
  await page.goto("/");
  const text = (await statCard(page, "Gastos").textContent()) ?? "";
  return Number(text.replace(/[$,]/g, ""));
}

test.describe("Editar y eliminar movimientos", () => {
  // Usa el usuario de gastos y deja sus datos como los encontró (el gasto se crea y se borra),
  // así no depende del orden respecto a expenses.spec.ts.
  test("editar el monto de un gasto actualiza el dashboard y borrarlo pide confirmación", async ({ page }) => {
    await loginAs(page, "expenses");
    const baseline = await spentOnDashboard(page);

    await page.goto("/gastos");
    await page.getByLabel("Descripción").fill("Taxi editable E2E");
    await page.getByLabel("Monto").fill("50");
    await page.getByLabel("Fecha").fill(todayIso());
    await page.getByLabel("Cuenta").selectOption({ label: "Banco E2E" });
    await page.getByLabel("Categoría", { exact: true }).selectOption({ label: "Comida E2E" });
    await page.getByRole("button", { name: "Registrar gasto" }).click();

    const row = page.locator("li").filter({ hasText: "Taxi editable E2E" });
    await expect(row).toContainText(money(50));
    expect(await spentOnDashboard(page)).toBeCloseTo(baseline + 50, 2);

    // Editar: el formulario se abre dentro de la fila con los valores actuales.
    await page.goto("/gastos");
    await row.getByRole("button", { name: "Editar Taxi editable E2E" }).click();
    await expect(row.getByLabel("Descripción")).toHaveValue("Taxi editable E2E");
    await row.getByLabel("Monto").fill("80");
    await row.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(row.getByRole("button", { name: "Guardar cambios" })).toBeHidden();
    await expect(row).toContainText(money(80));
    expect(await spentOnDashboard(page)).toBeCloseTo(baseline + 80, 2);

    // Eliminar: el primer clic solo pide confirmación; cancelar no borra nada.
    await page.goto("/gastos");
    await row.getByRole("button", { name: "Eliminar Taxi editable E2E" }).click();
    await expect(row).toContainText("¿Eliminar \"Taxi editable E2E\"");
    await row.getByRole("button", { name: "Cancelar" }).click();
    await expect(row).toBeVisible();

    await row.getByRole("button", { name: "Eliminar Taxi editable E2E" }).click();
    await row.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(page.locator("li").filter({ hasText: "Taxi editable E2E" })).toHaveCount(0);
    expect(await spentOnDashboard(page)).toBeCloseTo(baseline, 2);
  });

  test("un presupuesto se puede editar y la asignación nueva se refleja en la tarjeta", async ({ page }) => {
    await loginAs(page, "transfers");
    await page.goto("/presupuestos");
    const card = page.locator("li").filter({ has: page.getByText("Presupuesto Transfer E2E", { exact: true }) });
    await card.getByRole("button", { name: "Editar Presupuesto Transfer E2E" }).click();
    await card.getByLabel("Monto asignado a Comida Transfer").fill("650");
    await card.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(card.getByRole("button", { name: "Guardar cambios" })).toBeHidden();
    await expect(card.locator("li").filter({ hasText: "Comida Transfer" })).toContainText(money(650));

    // Asignar más que el total se rechaza con el mensaje del dominio y no cambia nada.
    await card.getByRole("button", { name: "Editar Presupuesto Transfer E2E" }).click();
    await card.getByLabel("Monto asignado a Comida Transfer").fill("5000");
    await card.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(card).toContainText("supera el presupuesto global");
    await card.getByRole("button", { name: "Cancelar edición" }).click();
    await expect(card.locator("li").filter({ hasText: "Comida Transfer" })).toContainText(money(650));

    // Devolver el valor sembrado para no afectar a otras specs.
    await card.getByRole("button", { name: "Editar Presupuesto Transfer E2E" }).click();
    await card.getByLabel("Monto asignado a Comida Transfer").fill("500");
    await card.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(card.locator("li").filter({ hasText: "Comida Transfer" })).toContainText(money(500));
  });
});
