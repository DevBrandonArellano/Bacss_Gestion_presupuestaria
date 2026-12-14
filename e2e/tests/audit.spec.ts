import { expect, test } from "@playwright/test";
import { todayIso } from "../support/data";
import { loginAs } from "../support/helpers";

/**
 * Usa el usuario `expenses` (dueño de su organización, ve la auditoría). El gasto
 * se crea, se edita y se borra dentro del test: no cambia los datos de otras specs.
 */
test.describe("Auditoría", () => {
  test("editar un gasto queda registrado con el antes y el después, y se puede filtrar", async ({ page }) => {
    const description = `Auditado E2E ${Date.now()}`;
    await loginAs(page, "expenses");

    await page.goto("/gastos");
    await page.getByLabel("Descripción").fill(description);
    await page.getByLabel("Monto").fill("30");
    await page.getByLabel("Fecha").fill(todayIso());
    await page.getByLabel("Cuenta").selectOption({ label: "Banco E2E" });
    await page.getByLabel("Categoría", { exact: true }).selectOption({ label: "Comida E2E" });
    await page.getByRole("button", { name: "Registrar gasto" }).click();
    const row = page.locator("li").filter({ hasText: description });
    await expect(row).toBeVisible();

    await row.getByRole("button", { name: `Editar ${description}` }).click();
    await row.getByLabel("Monto").fill("45");
    await row.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(row.getByRole("button", { name: "Guardar cambios" })).toBeHidden();

    await page.getByRole("link", { name: "Auditoría" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Auditoría" })).toBeVisible();
    const log = page.getByRole("list", { name: "Registro de auditoría" });

    // Lo más reciente primero: la edición, con solo el campo que cambió.
    const edited = log.locator('li[data-action="EXPENSE_UPDATED"]').first();
    await expect(edited).toContainText("Editó un gasto");
    await expect(edited).toContainText("expenses@e2e.test");
    const change = edited.getByRole("row").filter({ hasText: "Monto" });
    await expect(log.locator('li[data-action="EXPENSE_CREATED"]').first()).toContainText("Banco E2E"); // ids → nombres
    await expect(change).toContainText("30");
    await expect(change).toContainText("45");
    await expect(edited.getByRole("row")).toHaveCount(2); // encabezado + Monto

    // Los filtros ofrecen solo lo que existe; un rango de fechas pasado deja la lista vacía.
    await expect(page.getByLabel("Entidad").locator("option")).toContainText(["Todas", "Gasto"]);
    await page.getByLabel("Entidad").selectOption({ label: "Gasto" });
    await page.getByLabel("Hasta").fill("2020-01-31");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/entidad=Expense.*hasta=2020-01-31/);
    await expect(page.getByText("No hay cambios registrados con estos filtros.")).toBeVisible();

    // Limpieza: el borrado también queda auditado.
    await page.goto("/gastos");
    await row.getByRole("button", { name: `Eliminar ${description}` }).click();
    await row.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(page.locator("li").filter({ hasText: description })).toHaveCount(0);
    await page.goto("/auditoria?entidad=Expense");
    await expect(log.locator("li").first()).toHaveAttribute("data-action", "EXPENSE_DELETED");
  });
});
