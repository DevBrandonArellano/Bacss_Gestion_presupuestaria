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

  console.log(`Seed OK: organización "${organization.name}" (${organization.id})`);
  console.log(`Usuario demo: ${DEMO_EMAIL} / ${process.env.SEED_DEMO_PASSWORD ? "(valor de SEED_DEMO_PASSWORD)" : DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
