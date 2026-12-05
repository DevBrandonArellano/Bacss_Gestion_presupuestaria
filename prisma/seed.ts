import { hashPassword } from "better-auth/crypto";
import { createPrismaClient } from "@/lib/data/prisma";

// El seed corre con DIRECT_URL (rol owner de Postgres, sin restricciones de RLS)
// en vez de DATABASE_URL, que usa un rol de aplicacion sin BYPASSRLS que no
// veria las filas insertadas por upsert.
const directUrl = process.env.DIRECT_URL;
if (!directUrl) throw new Error("Falta DIRECT_URL.");

// Guardrail: crea un usuario con contraseña conocida. Solo en bases locales.
const host = new URL(directUrl).hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  throw new Error(`Seed rechazado: DIRECT_URL apunta a "${host}". El usuario demo solo existe en local.`);
}

const prisma = createPrismaClient(directUrl);

const DEMO_EMAIL = "demo@gestion-presupuestaria.local";
// `||` y no `??`: una variable definida pero vacía (SEED_DEMO_PASSWORD=) también
// debe caer al default, nunca dejar al usuario con contraseña vacía.
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "demo-password";
if (DEMO_PASSWORD.length < 8) throw new Error("SEED_DEMO_PASSWORD debe tener al menos 8 caracteres.");

// `npm run db:seed:alertas` (= `prisma db seed -- --scenario=alertas`)
const SCENARIO = process.argv.find((arg) => arg.startsWith("--scenario="))?.split("=")[1];

/**
 * Escenario "alertas" (determinista, para E2E y QA manual): presupuesto del
 * mes en curso (UTC) con
 *   - Alimentación: $100 asignados, $90 gastados → 90% → RISK (umbral 85%)
 *   - Transporte:   $200 asignados, $20 gastados → 10% → NORMAL, $180 libres
 * Con DEFAULT_THRESHOLDS y detectReallocationOpportunities esto produce una
 * alerta THRESHOLD/RISK en Alimentación y una recomendación
 * REALLOCATION_OPPORTUNITY de $5.89 desde Transporte: el mínimo que deja a
 * Alimentación por debajo del 85% (90 / (100 + X) < 0.85).
 *
 * Idempotente: re-ejecutarlo restablece montos y fechas, incluso si antes se
 * aplicó la redistribución. Borra las alertas y redistribuciones del
 * presupuesto del escenario para que cada corrida arranque igual.
 */
async function seedAlertScenario(organizationId: string, userId: string) {
  const now = new Date();
  const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
  const budgetId = `${organizationId}-escenario-alertas`;
  const accountId = `${organizationId}-efectivo`;
  const lines = [
    { name: "Alimentación", assigned: 100, spent: 90 },
    { name: "Transporte", assigned: 200, spent: 20 },
  ];

  await prisma.budgetReallocation.deleteMany({ where: { organizationId, to: { budgetId } } });
  await prisma.notification.deleteMany({ where: { budgetAlert: { budgetId } } });
  await prisma.budgetAlert.deleteMany({ where: { budgetId } });

  await prisma.budget.upsert({
    where: { id: budgetId },
    update: { startDate, endDate, totalAmount: 300 },
    create: {
      id: budgetId,
      organizationId,
      name: "Escenario de alertas",
      periodType: "MONTHLY",
      startDate,
      endDate,
      totalAmount: 300,
    },
  });

  for (const line of lines) {
    const categoryId = `${organizationId}-${line.name}`;
    await prisma.budget2CategoryAllocation.upsert({
      where: { budgetId_categoryId: { budgetId, categoryId } },
      update: { amount: line.assigned },
      create: { budgetId, categoryId, amount: line.assigned, allocationType: "FIXED" },
    });
    const expenseId = `${organizationId}-escenario-gasto-${line.name}`;
    await prisma.expense.upsert({
      where: { id: expenseId },
      update: { amount: line.spent, date: now },
      create: {
        id: expenseId,
        organizationId,
        accountId,
        categoryId,
        amount: line.spent,
        date: now,
        description: `Gasto del escenario (${line.name})`,
        createdById: userId,
      },
    });
  }

  console.log("Escenario 'alertas': Alimentación 90/100 (RISK) · Transporte 20/200 (NORMAL) → redistribución sugerida $5.89.");
}

async function main() {
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: { email: DEMO_EMAIL, name: "Usuario Demo", emailVerified: true },
  });

  // Credencial de Better Auth (mismo formato que crea /api/auth/sign-up/email).
  // `update` también fija la contraseña: re-correr el seed la sincroniza con
  // SEED_DEMO_PASSWORD en vez de dejar la anterior.
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  await prisma.authAccount.upsert({
    where: { providerId_accountId: { providerId: "credential", accountId: user.id } },
    update: { password: passwordHash },
    create: { userId: user.id, providerId: "credential", accountId: user.id, password: passwordHash },
  });

  const organization = await prisma.organization.upsert({
    where: { id: `${user.id}-personal` },
    update: {},
    create: {
      id: `${user.id}-personal`,
      name: "Personal",
      type: "PERSONAL",
      currency: "USD",
      memberships: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
  });

  const categoryNames = [
    "Vivienda",
    "Alimentación",
    "Transporte",
    "Entretenimiento",
    "Salud",
    "Otros",
  ];

  await Promise.all(
    categoryNames.map((name, order) =>
      prisma.category.upsert({
        where: { id: `${organization.id}-${name}` },
        update: {},
        create: {
          id: `${organization.id}-${name}`,
          organizationId: organization.id,
          name,
          kind: "EXPENSE",
          order,
        },
      }),
    ),
  );

  await prisma.account.upsert({
    where: { id: `${organization.id}-efectivo` },
    update: {},
    create: {
      id: `${organization.id}-efectivo`,
      organizationId: organization.id,
      name: "Efectivo",
      type: "CASH",
    },
  });

  if (SCENARIO === "alertas") {
    await seedAlertScenario(organization.id, user.id);
  } else if (SCENARIO) {
    throw new Error(`Escenario desconocido: "${SCENARIO}". Disponibles: alertas.`);
  }

  console.log(`Seed OK: organización "${organization.name}" (${organization.id})`);
  console.log(`Usuario demo: ${DEMO_EMAIL} / ${process.env.SEED_DEMO_PASSWORD ? "(valor de SEED_DEMO_PASSWORD)" : DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
