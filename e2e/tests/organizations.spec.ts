import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { E2E_PASSWORD, todayIso, USERS } from "../support/data";
import { E2E_DIRECT_URL } from "../support/env";
import { loginAs } from "../support/helpers";

/**
 * Modo empresa de punta a punta. Dueño: `dashboardEmpty`; invitado: `login`.
 * Ninguno de los dos pierde nada: crear una empresa o unirse a una agrega una
 * membresía, y sin cookie de organización activa (contexto nuevo del
 * navegador) ambos siguen entrando a su organización personal, que es lo que
 * ven auth.spec.ts, dashboard.spec.ts y notifications.spec.ts.
 */
async function seedBusinessCatalog(organizationName: string) {
  const client = new pg.Client({ connectionString: E2E_DIRECT_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ id: string }>(`select id from organizations where name = $1`, [organizationName]);
    const orgId = rows[0].id;
    await client.query(
      `insert into accounts (id, "organizationId", name, type, "createdAt", "updatedAt") values ($1, $2, 'Caja Empresa', 'CASH', now(), now())`,
      [randomUUID(), orgId],
    );
    await client.query(
      `insert into categories (id, "organizationId", name, kind, "createdAt", "updatedAt") values ($1, $2, 'Insumos', 'EXPENSE', now(), now())`,
      [randomUUID(), orgId],
    );
  } finally {
    await client.end();
  }
}

test.describe("Modo empresa", () => {
  test("crear empresa, invitar, aceptar, y un rol rebajado a Visor es rechazado por el servidor", async ({ page: owner, browser }) => {
    const company = `Empresa E2E ${randomUUID().slice(0, 6)}`;

    // Dueño: crea la empresa (queda activa) e invita como Empleado.
    await loginAs(owner, "dashboardEmpty");
    await owner.getByRole("link", { name: "Organización" }).click();
    await owner.getByLabel("Nombre de la empresa").fill(company);
    await owner.getByRole("button", { name: "Crear empresa" }).click();
    await expect(owner.getByRole("heading", { level: 1, name: "Organización" })).toBeVisible();
    await expect(owner.getByText(`${company} · Empresa · tu rol: Propietario`)).toBeVisible();
    await expect(owner.getByTestId("organization-switcher")).toHaveValue(/.+/);

    await owner.getByLabel("Email").fill(USERS.login.email);
    await owner.getByLabel("Rol").selectOption({ label: "Empleado" });
    await owner.getByRole("button", { name: "Invitar" }).click();
    const link = (await owner.getByTestId("invitation-link").textContent())!.trim();
    expect(link).toMatch(/\/invitacion\/[0-9a-f-]{36}\.[A-Za-z0-9_-]+$/);
    await expect(owner.getByRole("list", { name: "Invitaciones pendientes" })).toContainText(USERS.login.email);
    await seedBusinessCatalog(company);

    // Invitado: abre el enlace sin sesión → login → vuelve a la invitación y acepta.
    const guestContext = await browser.newContext();
    const guest = await guestContext.newPage();
    await guest.goto(link);
    await expect(guest).toHaveURL(/\/login\?next=%2Finvitacion%2F/);
    await guest.getByLabel("Email").fill(USERS.login.email);
    await guest.getByLabel("Contraseña").fill(E2E_PASSWORD);
    await guest.getByRole("button", { name: "Entrar" }).click();
    await expect(guest.getByText(`Te invitaron a ${company} como Empleado.`)).toBeVisible();
    await guest.getByRole("button", { name: "Aceptar invitación" }).click();
    await expect(guest).toHaveURL(/\/$/);
    await expect(guest.getByTestId("organization-switcher").locator("option:checked")).toContainText(company);

    // Como Empleado ve el formulario de gastos; como no gestiona miembros, no puede invitar.
    await guest.goto("/organizacion");
    await expect(guest.getByRole("button", { name: "Invitar" })).toHaveCount(0);
    await guest.goto("/gastos");
    await guest.getByLabel("Descripción").fill("Compra de insumos");
    await guest.getByLabel("Monto").fill("12.00");
    await guest.getByLabel("Fecha").fill(todayIso());
    await guest.getByLabel("Cuenta").selectOption({ label: "Caja Empresa" });
    await guest.getByLabel("Categoría", { exact: true }).selectOption({ label: "Insumos" });

    // El dueño lo rebaja a Visor mientras el invitado tiene el formulario abierto.
    await owner.goto("/organizacion");
    const member = owner.locator(`li[data-member="${USERS.login.email}"]`);
    await member.getByLabel(`Rol de ${USERS.login.email}`).selectOption({ label: "Visor" });
    await member.getByRole("button", { name: "Cambiar rol" }).click();
    await expect(member).toContainText("Visor");

    // El botón seguía ahí, pero el servidor rechaza: la autorización no depende de la UI.
    await guest.getByRole("button", { name: "Registrar gasto" }).click();
    await expect(guest.getByText("no permite registrar o cambiar movimientos")).toBeVisible();
    await guest.reload();
    await expect(guest.getByTestId("read-only-notice")).toContainText("Visor");
    await expect(guest.getByRole("button", { name: "Registrar gasto" })).toHaveCount(0);
    await expect(guest.getByText("Compra de insumos")).toHaveCount(0);

    // Un Visor tampoco ve la auditoría: ni el enlace, ni el contenido si entra por URL.
    await expect(guest.getByRole("link", { name: "Auditoría" })).toHaveCount(0);
    await guest.goto("/auditoria");
    await expect(guest.getByTestId("read-only-notice")).toContainText("Visor");
    await expect(guest.getByRole("list", { name: "Registro de auditoría" })).toHaveCount(0);

    await guestContext.close();
  });
});
