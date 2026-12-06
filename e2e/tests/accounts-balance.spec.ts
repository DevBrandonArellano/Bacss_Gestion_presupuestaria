import { expect, test, type Page } from "@playwright/test";
import { todayIso } from "../support/data";
import { loginAs } from "../support/helpers";

/** `$1,234.50` / `-$300.00` → número. */
function parseMoney(text: string | null): number {
  return Number((text ?? "").replace(/[$,\s]/g, ""));
}

/** Abre el libro mayor de una cuenta desde /cuentas y devuelve su saldo. */
async function balanceOf(page: Page, accountName: string): Promise<number> {
  await page.goto("/cuentas");
  await page.getByRole("link", { name: new RegExp(accountName) }).click();
  await expect(page.getByRole("heading", { level: 1, name: accountName })).toBeVisible();
  return parseMoney(await page.getByTestId("account-balance").textContent());
}

test.describe("Saldos por cuenta", () => {
  // Usa el usuario de transferencias y deshace lo que crea (la transferencia se borra),
  // así no depende del orden respecto a transfers.spec.ts.
  test("una transferencia baja el saldo de origen, sube el de destino y aparece en ambos libros mayores", async ({ page }) => {
    await loginAs(page, "transfers");
    const fromBefore = await balanceOf(page, "Corriente E2E");
    const toBefore = await balanceOf(page, "Ahorro E2E");

    await page.goto("/cuentas");
    await page.getByLabel("Desde").selectOption({ label: "Corriente E2E" });
    await page.getByLabel("Hacia").selectOption({ label: "Ahorro E2E" });
    await page.getByLabel("Monto", { exact: true }).fill("40");
    await page.getByLabel("Fecha").fill(todayIso());
    await page.getByRole("button", { name: "Registrar transferencia" }).click();
    await expect(page.locator("li").filter({ hasText: "Corriente E2E → Ahorro E2E" }).first()).toBeVisible();

    expect(await balanceOf(page, "Corriente E2E")).toBeCloseTo(fromBefore - 40, 2);
    await expect(page.locator("li").filter({ hasText: "Transferencia a Ahorro E2E" }).first()).toContainText("−$40.00");
    expect(await balanceOf(page, "Ahorro E2E")).toBeCloseTo(toBefore + 40, 2);
    await expect(page.locator("li").filter({ hasText: "Transferencia desde Corriente E2E" }).first()).toContainText("+$40.00");

    // El dashboard muestra el total de las cuentas: una transferencia no lo cambia.
    await page.goto("/");
    const total = parseMoney(await page.getByTestId("dashboard-total-balance").textContent());
    expect(total).toBeCloseTo(fromBefore + toBefore, 2);

    // Limpieza: borrar la transferencia recién creada (la de $40.00).
    await page.goto("/cuentas");
    const row = page.locator("li").filter({ hasText: "Corriente E2E → Ahorro E2E" }).filter({ hasText: "$40.00" }).first();
    await row.getByRole("button", { name: /^Eliminar/ }).click();
    await row.getByRole("button", { name: "Sí, eliminar" }).click();
    expect(await balanceOf(page, "Corriente E2E")).toBeCloseTo(fromBefore, 2);
  });

  test("una cuenta con saldo no se archiva; en $0 se archiva, sale de los formularios y se restaura", async ({ page }) => {
    await loginAs(page, "transfers");
    await page.goto("/cuentas");
    await page.getByLabel("Nombre").fill("Caja archivable E2E");
    await page.getByLabel("Tipo").selectOption("CASH");
    await page.getByLabel("Saldo inicial").fill("10");
    await page.getByRole("button", { name: "Agregar cuenta" }).click();
    expect(await balanceOf(page, "Caja archivable E2E")).toBe(10);

    // Con saldo: el archivado se rechaza con el motivo.
    await page.getByRole("button", { name: "Archivar", exact: true }).click();
    await page.getByRole("button", { name: "Sí, archivar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "No se puede archivar" })).toContainText("$10.00");
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();

    // Dejar el saldo inicial en 0 y archivar.
    await page.getByRole("button", { name: "Editar cuenta" }).click();
    await page.getByLabel("Saldo inicial").fill("0");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByTestId("account-balance")).toHaveText("$0.00");
    await page.getByRole("button", { name: "Archivar", exact: true }).click();
    await page.getByRole("button", { name: "Sí, archivar" }).click();
    await expect(page.getByRole("button", { name: "Restaurar cuenta" })).toBeVisible();

    // Ya no se ofrece en los formularios de movimientos.
    await page.goto("/gastos");
    await expect(page.getByLabel("Cuenta").locator("option", { hasText: "Caja archivable E2E" })).toHaveCount(0);

    // Aparece en "Archivadas" y se puede restaurar.
    await page.goto("/cuentas");
    const archived = page.locator("li").filter({ hasText: "Caja archivable E2E" });
    await archived.getByRole("button", { name: "Restaurar" }).click();
    await expect(page.getByRole("link", { name: /Caja archivable E2E/ })).toBeVisible();

    // Limpieza: dejarla archivada (no altera los selectores de otras specs).
    await page.getByRole("link", { name: /Caja archivable E2E/ }).click();
    await page.getByRole("button", { name: "Archivar", exact: true }).click();
    await page.getByRole("button", { name: "Sí, archivar" }).click();
    await expect(page.getByRole("button", { name: "Restaurar cuenta" })).toBeVisible();
  });
});
