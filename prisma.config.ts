import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

// Next.js usa .env.local para desarrollo; Prisma CLI ya no carga .env solo.
// `quiet`: sin esto, dotenv imprime en stdout y ensucia salidas que se
// redirigen a archivo (p. ej. `prisma migrate diff --script > migration.sql`).
loadEnv({ path: ".env.local", quiet: true });
loadEnv({ quiet: true });

const directUrl = process.env.DIRECT_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // El CLI de Prisma (migrate/db execute/seed) usa la conexión directa con el
  // rol owner. Es opcional a propósito: `prisma generate` (postinstall) no se
  // conecta a nada y debe funcionar en un clon limpio sin variables de entorno.
  // Los comandos que sí conectan fallan con un error explícito si falta.
  ...(directUrl ? { datasource: { url: directUrl } } : {}),
});
