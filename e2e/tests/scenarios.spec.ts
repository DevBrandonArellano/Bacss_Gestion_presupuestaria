import { expect, test } from "@playwright/test";
import { loginAs } from "../support/helpers";

/**
 * Usa el usuario `dashboard` (Comida Dashboard: $400 presupuestados, $100
 * gastados). Un escenario no modifica presupuestos ni movimientos, así que no
 * altera lo que verifica dashboard.spec.ts; el escenario se borra al final.
 */
test.describe("Escenarios", () => {
  test("recortar una categoría la lleva a Excedido en vivo; se guarda, se compara con hoy y se borra", async ({ page }) => {
    await loginAs(page, "dashboard");
    await page.getByRole("link", { name: "Escenarios" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Escenarios" })).toBeVisible();

    const status = page.getByTestId("scenario-status-Comida Dashboard");
    await expect(status).toContainText("Normal");

    // −80 %: $400 → $80 con $100 ya gastados ⇒ Excedido (el cálculo corre en el navegador).
    await page.getByLabel("Presupuesto ±% (Comida Dashboard)").fill("-80");
    await expect(status).toContainText("Excedido");
    await expect(status).toContainText("superó su presupuesto");

    await page.getByLabel("Nombre").fill("Recorte de comida E2E");
    await page.getByRole("button", { name: "Guardar escenario" }).click();

    await expect(page).toHaveURL(/\/escenarios\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1, name: "Recorte de comida E2E" })).toBeVisible();
    const saved = page.getByRole("table", { name: "Escenario al guardarlo" });
    await expect(saved.locator('tr[data-category="Comida Dashboard"]')).toContainText("Excedido");
    await expect(saved.locator('tr[data-category="Comida Dashboard"]')).toContainText("$80.00");
    await expect(page.getByRole("table", { name: "Escenario con los datos de hoy" })).toBeVisible();

    await page.getByRole("link", { name: "Escenarios", exact: true }).first().click();
    await expect(page.getByRole("list", { name: "Escenarios guardados" })).toContainText("1 categoría excedida");

    await page.getByRole("list", { name: "Escenarios guardados" }).getByRole("link", { name: /Recorte de comida E2E/ }).click();
    await page.getByRole("button", { name: "Borrar escenario" }).click();
    await page.getByRole("button", { name: "Sí, borrar" }).click();
    await expect(page).toHaveURL(/\/escenarios$/);
    await expect(page.getByText("Todavía no guardaste ningún escenario.")).toBeVisible();
  });
});
