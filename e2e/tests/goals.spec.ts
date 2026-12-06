import { expect, test } from "@playwright/test";
import { loginAs } from "../support/helpers";

/** Fecha `yyyy-mm-dd` dentro de `months` meses (fecha local, como un `<input type="date">`). */
function monthsAhead(months: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

test.describe("Metas financieras", () => {
  test("crear una meta, aportar, ver el progreso (también en el dashboard), rechazar un retiro excesivo y eliminarla", async ({
    page,
  }) => {
    const name = `Fondo E2E ${Date.now()}`;
    await loginAs(page, "dashboardEmpty");
    await page.getByRole("link", { name: "Metas" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Metas" })).toBeVisible();

    await page.getByLabel("Nombre").fill(name);
    await page.getByLabel("Monto objetivo").fill("1200");
    await page.getByLabel("Fecha meta (opcional)").fill(monthsAhead(12));
    await page.getByLabel("Prioridad").selectOption({ label: "Alta" });
    await page.getByLabel("Ya ahorrado (opcional)").fill("300");
    await page.getByRole("button", { name: "Crear meta" }).click();

    const card = page.getByRole("list", { name: "Lista de metas" }).getByRole("link").filter({ hasText: name });
    await expect(card).toContainText("$300.00");
    await expect(card).toContainText("25%");
    // Lo ya ahorrado no es ritmo: una meta nueva no aparece como "Atrasada".
    await expect(card).toContainText("Recién creada");
    await expect(card.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");

    await card.click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await page.getByLabel("Monto").fill("300");
    await page.getByLabel("Nota (opcional)").fill("Quincena E2E");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect(page.getByTestId("goal-current")).toHaveText("$600.00");
    await expect(page.getByTestId("goal-percent")).toHaveText("50%");
    await expect(page.getByRole("list", { name: "Historial de aportes" })).toContainText("Quincena E2E");
    await expect(page.getByText("Al día", { exact: true })).toBeVisible();

    // No se puede retirar más de lo ahorrado.
    await page.getByLabel("Movimiento").selectOption({ label: "Retiro" });
    await page.getByLabel("Monto").fill("1000");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "No puedes retirar más de lo ahorrado" })).toBeVisible();
    await expect(page.getByTestId("goal-current")).toHaveText("$600.00");

    await page.goto("/");
    const widget = page.getByRole("region", { name: "Metas" });
    await expect(widget).toContainText(name);
    await expect(widget.getByRole("progressbar", { name: `${name}: 50% logrado` })).toBeVisible();

    // Limpieza (y prueba del borrado): eliminar con confirmación vuelve a /metas.
    await widget.getByRole("link", { name: new RegExp(name) }).click();
    await page.getByRole("button", { name: "Eliminar meta" }).click();
    await page.getByRole("button", { name: "Sí, eliminar meta" }).click();
    await expect(page).toHaveURL(/\/metas$/);
    await expect(page.getByText(name)).toHaveCount(0);
  });
});
