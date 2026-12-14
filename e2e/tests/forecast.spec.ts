import { expect, test } from "@playwright/test";
import { loginAs } from "../support/helpers";

/**
 * Proyección a futuro en /escenarios con el usuario `dashboard`. Solo lee datos:
 * los valores dependen de la semilla, así que se comparan entre sí (horizontes,
 * efecto de un ingreso adicional) en vez de fijarlos.
 */
const toNumber = (text: string) => Number(text.replace(/[^0-9.-]/g, ""));

test.describe("Proyección a futuro", () => {
  test("cambia entre 3, 6, 9 y 12 meses y refleja un ingreso adicional cada mes", async ({ page }) => {
    await loginAs(page, "dashboard");
    await page.goto("/escenarios");
    const panel = page.getByTestId("forecast");
    await expect(panel.getByRole("heading", { name: "Proyección a futuro" })).toBeVisible();

    const horizon = panel.getByRole("group", { name: "Horizonte" });
    const rows = panel.getByRole("table", { name: "Proyección mes a mes" }).locator("tbody tr");
    await expect(horizon.getByRole("button", { name: "6 meses" })).toHaveAttribute("aria-pressed", "true");
    for (const months of [3, 6, 9, 12]) {
      await horizon.getByRole("button", { name: `${months} meses` }).click();
      await expect(horizon.getByRole("button", { name: `${months} meses` })).toHaveAttribute("aria-pressed", "true");
      await expect(rows).toHaveCount(months);
      await expect(panel.getByText(`Saldo en ${months} meses`)).toBeVisible();
    }

    const endBalance = panel.getByTestId("forecast-end-balance");
    const before = toNumber(await endBalance.innerText());
    await page.getByLabel(/Ingreso adicional/).fill("1000");
    // 12 meses × $1.000 adicionales.
    await expect.poll(async () => toNumber(await endBalance.innerText())).toBeCloseTo(before + 12_000, 2);
    await expect(rows.first()).toContainText("Mes 1");
  });
});
