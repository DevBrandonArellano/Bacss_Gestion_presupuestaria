import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { USERS } from "../support/data";
import { E2E_DIRECT_URL } from "../support/env";
import { loginAs } from "../support/helpers";

/**
 * Inserta notificaciones como lo hace el cron de alertas (`syncBudgetAlerts`).
 * El arnés genera un CRON_SECRET aleatorio que no expone, así que la spec no
 * puede invocar la ruta; la creación por el cron se prueba en
 * lib/data/__tests__/notification-repository.test.ts.
 */
async function seedNotifications(email: string, items: { type: string; title: string; body: string }[]) {
  const client = new pg.Client({ connectionString: E2E_DIRECT_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ id: string }>("select id from users where email = $1", [email]);
    for (const [index, item] of items.entries()) {
      await client.query(
        `insert into notifications (id, "userId", type, title, body, status, "createdAt")
         values ($1, $2, $3, $4, $5, 'UNREAD', now() - ($6 || ' minutes')::interval)`,
        [randomUUID(), rows[0].id, item.type, item.title, item.body, String(index * 5)],
      );
    }
  } finally {
    await client.end();
  }
}

test.describe("Notificaciones", () => {
  test("la campana cuenta las no leídas; marcar como leída y archivar las actualiza", async ({ page }) => {
    await seedNotifications(USERS.dashboardEmpty.email, [
      { type: "CRITICAL", title: "Comida E2E: Alerta de presupuesto", body: "Llevas el 100 % del presupuesto de Comida." },
      { type: "WARNING", title: "Ocio E2E: Ritmo de gasto", body: "Estás gastando más rápido de lo esperado." },
    ]);
    await loginAs(page, "dashboardEmpty");

    const bell = page.getByRole("link", { name: /^Notificaciones/ });
    await expect(bell).toHaveAccessibleName("Notificaciones (2 sin leer)");
    await bell.click();
    await expect(page.getByRole("heading", { level: 1, name: "Notificaciones" })).toBeVisible();

    const list = page.getByRole("list", { name: "Lista de notificaciones" });
    const critical = list.getByRole("listitem").filter({ hasText: "Comida E2E: Alerta de presupuesto" });
    const warning = list.getByRole("listitem").filter({ hasText: "Ocio E2E: Ritmo de gasto" });
    await expect(critical.getByRole("img", { name: "Sin leer" })).toBeVisible();

    await critical.getByRole("button", { name: "Marcar como leída" }).click();
    await expect(critical.getByRole("img", { name: "Sin leer" })).toHaveCount(0);
    await expect(bell).toHaveAccessibleName("Notificaciones (1 sin leer)");

    await warning.getByRole("button", { name: "Archivar" }).click();
    await expect(list.getByRole("listitem").filter({ hasText: "Ocio E2E" })).toHaveCount(0);
    await page.getByRole("link", { name: "Archivadas" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Ocio E2E: Ritmo de gasto" })).toBeVisible();
    await expect(bell).toHaveAccessibleName("Notificaciones");

    // Limpieza: archivar la que quedó en la bandeja.
    await page.getByRole("link", { name: /^Bandeja/ }).click();
    await page.getByRole("listitem").filter({ hasText: "Comida E2E" }).getByRole("button", { name: "Archivar" }).click();
    await expect(page.getByText("No tienes notificaciones.", { exact: false })).toBeVisible();
  });

  test("las preferencias se guardan: activar el correo para una alerta persiste al recargar", async ({ page }) => {
    await loginAs(page, "dashboardEmpty");
    await page.goto("/ajustes/notificaciones");

    const emailThreshold = page.getByRole("checkbox", { name: "Umbral de gasto: por correo" });
    const appThreshold = page.getByRole("checkbox", { name: "Umbral de gasto: en la app" });
    await expect(emailThreshold).not.toBeChecked();
    await expect(appThreshold).toBeChecked();

    await emailThreshold.check();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    await expect(page.getByRole("status")).toHaveText("Preferencias guardadas.");
    await page.reload();
    await expect(page.getByRole("checkbox", { name: "Umbral de gasto: por correo" })).toBeChecked();

    // Limpieza: volver al valor por defecto.
    await page.getByRole("checkbox", { name: "Umbral de gasto: por correo" }).uncheck();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    await expect(page.getByRole("status")).toHaveText("Preferencias guardadas.");
  });
});
