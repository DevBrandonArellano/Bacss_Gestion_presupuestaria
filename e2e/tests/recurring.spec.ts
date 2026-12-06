import { expect, test } from "@playwright/test";
import { loginAs } from "../support/helpers";

/**
 * Una regla que empieza hoy genera su primera ocurrencia al crearse (la corrida
 * diaria del cron es idempotente y se prueba en recurring-repository.test.ts;
 * el arnés no expone CRON_SECRET para invocarla desde aquí).
 */
test.describe("Movimientos recurrentes", () => {
  test("una regla con confirmación deja el gasto pendiente; al confirmarlo con otro monto aparece en Gastos", async ({ page }) => {
    const description = `Suscripción E2E ${Date.now()}`;
    await loginAs(page, "expenses");
    await page.getByRole("link", { name: "Recurrentes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Recurrentes" })).toBeVisible();

    await page.getByLabel("Tipo").selectOption({ label: "Gasto" });
    await page.getByLabel("Descripción").fill(description);
    await page.getByLabel("Monto", { exact: true }).fill("100");
    await page.getByLabel("Cuenta").selectOption({ label: "Banco E2E" });
    await page.getByLabel("Categoría", { exact: true }).selectOption({ label: "Comida E2E" });
    await page.getByLabel("Frecuencia").selectOption({ label: "Mensual" });
    // "Primera fecha" queda en hoy por defecto; "Registrar sin preguntar" desmarcado.
    await page.getByRole("button", { name: "Crear regla" }).click();

    const rules = page.getByRole("list", { name: "Reglas recurrentes" });
    await expect(rules.getByRole("listitem").filter({ hasText: description })).toContainText("Mensual");
    await expect(rules.getByRole("listitem").filter({ hasText: description })).toContainText("pide confirmación");

    const pendingRow = page.getByRole("list", { name: "Movimientos por confirmar" }).getByRole("listitem").filter({ hasText: description });
    await expect(pendingRow).toBeVisible();
    await pendingRow.getByLabel(`Monto de ${description}`).fill("123.45");
    await pendingRow.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByRole("list", { name: "Movimientos por confirmar" })).toHaveCount(0);

    await page.goto("/gastos");
    const expenseRow = page.locator("li").filter({ hasText: description });
    await expect(expenseRow).toContainText("$123.45");

    // Limpieza: el gasto generado y la regla (borrar la regla conserva el gasto, por eso se borra aparte).
    await expenseRow.getByRole("button", { name: `Eliminar ${description}` }).click();
    await expenseRow.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(page.locator("li").filter({ hasText: description })).toHaveCount(0);

    await page.goto("/recurrentes");
    const ruleRow = page.getByRole("list", { name: "Reglas recurrentes" }).getByRole("listitem").filter({ hasText: description });
    await ruleRow.getByRole("button", { name: "Eliminar" }).click();
    await ruleRow.getByRole("button", { name: "Sí, eliminar regla" }).click();
    await expect(page.getByText(description)).toHaveCount(0);
  });
});
