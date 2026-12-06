import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { USERS } from "../support/data";
import { E2E_DIRECT_URL } from "../support/env";
import { loginAs } from "../support/helpers";

/**
 * Usa el usuario `categories` (solo lo usa categories.spec.ts, que no mira
 * movimientos) y le da una cuenta y categorías propias, para no alterar los
 * totales que verifican las specs de gastos e ingresos.
 */
async function seedImportFixtures() {
  const client = new pg.Client({ connectionString: E2E_DIRECT_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ organizationId: string }>(
      `select m."organizationId" from memberships m join users u on u.id = m."userId" where u.email = $1`,
      [USERS.categories.email],
    );
    const orgId = rows[0].organizationId;
    await client.query(
      `insert into accounts (id, "organizationId", name, type, "createdAt", "updatedAt") values ($1, $2, 'Banco Import E2E', 'BANK', now(), now())`,
      [randomUUID(), orgId],
    );
    for (const [name, kind] of [
      ["Supermercado Import", "EXPENSE"],
      ["Suscripciones Import", "EXPENSE"],
      ["Sueldo Import", "INCOME"],
    ]) {
      await client.query(
        `insert into categories (id, "organizationId", name, kind, "createdAt", "updatedAt") values ($1, $2, $3, $4, now(), now())`,
        [randomUUID(), orgId, name, kind],
      );
    }
  } finally {
    await client.end();
  }
}

const CSV = [
  "Fecha;Concepto;Importe",
  "01/12/2026;Supermercado La Favorita;-45,20",
  "02/12/2026;NETFLIX.COM;-9,99",
  "03/12/2026;Pago nómina;1.500,00",
  "02/12/2026;NETFLIX.COM;-9,99",
  "31/02/2026;Fila con fecha imposible;-1",
].join("\n");

const file = { name: "extracto.csv", mimeType: "text/csv", buffer: Buffer.from(CSV, "utf8") };

test.describe("Importación de extractos", () => {
  test("una regla categoriza, se detectan duplicados y errores, y reimportar el mismo archivo no duplica", async ({ page }) => {
    await seedImportFixtures();
    await loginAs(page, "categories");
    await page.getByRole("link", { name: "Importar" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Importar" })).toBeVisible();

    // Regla: lo que diga "netflix" va a Suscripciones.
    await page.getByLabel("Si la descripción contiene").fill("netflix");
    await page.getByLabel("Usar la categoría").selectOption({ label: "Suscripciones Import" });
    await page.getByRole("button", { name: "Agregar regla" }).click();
    await expect(page.getByRole("list", { name: "Reglas de categoría" })).toContainText("Suscripciones Import");

    await page.getByLabel("Archivo CSV").setInputFiles(file);
    // Columnas adivinadas por el encabezado.
    await expect(page.getByLabel("Columna de fecha")).toHaveValue("0");
    await expect(page.getByLabel("Columna de descripción")).toHaveValue("1");
    await expect(page.getByLabel("Columna de monto")).toHaveValue("2");
    await page.getByRole("button", { name: "Ver vista previa" }).click();

    await expect(page.getByTestId("import-summary")).toHaveText("3 para importar · 1 duplicados · 1 con errores");
    // Regresión: la vista previa no debe reiniciar el formulario (React 19 lo hace tras una `action`).
    await expect(page.getByLabel("Columna de monto")).toHaveValue("2");
    await expect(page.getByLabel("Categoría de la línea 3")).toHaveValue(/.+/); // sugerida por la regla
    await expect(page.getByLabel("Categoría de la línea 3").locator("option:checked")).toHaveText("Suscripciones Import");
    await expect(page.locator('tr[data-status="ERROR"]')).toContainText("Fecha inválida");

    await page.getByLabel("Categoría por defecto para gastos").selectOption({ label: "Supermercado Import" });
    await page.getByLabel("Categoría por defecto para ingresos").selectOption({ label: "Sueldo Import" });
    await page.getByRole("button", { name: "Importar 3 movimientos" }).click();
    await expect(page.getByRole("status")).toContainText("Se importaron 3 movimientos");

    await page.goto("/gastos");
    await expect(page.locator("li").filter({ hasText: "NETFLIX.COM" })).toContainText("Suscripciones Import");
    await expect(page.locator("li").filter({ hasText: "Supermercado La Favorita" })).toContainText("$45.20");
    await page.goto("/ingresos");
    await expect(page.locator("li").filter({ hasText: "Pago nómina" })).toContainText("$1,500.00");

    // El mismo archivo otra vez: todo es duplicado, no hay nada que importar.
    await page.goto("/importar");
    await page.getByLabel("Archivo CSV").setInputFiles(file);
    await page.getByRole("button", { name: "Ver vista previa" }).click();
    await expect(page.getByTestId("import-summary")).toHaveText("0 para importar · 4 duplicados · 1 con errores");
    await expect(page.getByRole("button", { name: "Importar 0 movimientos" })).toBeDisabled();
  });
});
