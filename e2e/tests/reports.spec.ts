import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { loginAs } from "../support/helpers";

/**
 * Usa el usuario `reallocation`: tiene un único gasto sembrado hoy ($95 en
 * "Comida Realloc"). reallocation.spec.ts mueve presupuesto, no movimientos,
 * así que el reporte no depende del orden de las specs. Solo lee.
 */
test.describe("Reportes", () => {
  test("muestra totales y reparto del período, exporta el CSV y se imprime sin la navegación", async ({ page }) => {
    await loginAs(page, "reallocation");
    await page.getByRole("link", { name: "Reportes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Reportes" })).toBeVisible();

    await expect(page.getByTestId("report-total-Gastos")).toHaveText("$95.00");
    await expect(page.getByTestId("report-total-Ingresos")).toHaveText("$0.00");
    await expect(page.getByTestId("report-total-Neto")).toHaveText("-$95.00");
    await expect(page.getByRole("list", { name: "Totales por categoría" })).toContainText("Comida Realloc");
    await expect(page.getByRole("table", { name: "Movimientos del período" })).toContainText("Gasto que pone Comida en riesgo");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Descargar CSV" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^reporte_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.csv$/);
    const csv = (await readFile(await download.path())).toString("utf8");
    const lines = csv.replace(/^﻿/, "").trimEnd().split("\r\n");
    expect(lines[0]).toBe("Fecha,Tipo,Categoría,Subcategoría,Cuenta,Descripción,Monto");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/^\d{4}-\d{2}-\d{2},Gasto,Comida Realloc,,Banco Realloc,Gasto que pone Comida en riesgo,-95$/);

    // Un período sin movimientos: estado vacío.
    await page.getByLabel("Desde").fill("2020-01-01");
    await page.getByLabel("Hasta").fill("2020-01-31");
    await page.getByRole("button", { name: "Ver reporte" }).click();
    await expect(page.getByText("No hay movimientos en este período con estos filtros.")).toBeVisible();

    // Vista imprimible: sin barra lateral, cabecera ni filtros.
    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Ver reporte" })).toBeHidden();
    await expect(page.getByTestId("report-total-Gastos")).toBeVisible();
  });
});
