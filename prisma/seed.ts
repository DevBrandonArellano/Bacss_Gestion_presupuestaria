import { prisma } from "@/lib/data/prisma";

const DEMO_EMAIL = "demo@gestion-presupuestaria.local";

async function main() {
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: { email: DEMO_EMAIL, name: "Usuario Demo" },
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
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
