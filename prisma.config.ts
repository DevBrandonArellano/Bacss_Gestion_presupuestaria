import { config as loadEnv } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Next.js usa .env.local para desarrollo; Prisma CLI ya no carga .env automáticamente.
loadEnv({ path: ".env.local" });
loadEnv();

type Env = {
  DIRECT_URL: string;
};

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // El CLI de Prisma (migrate/db execute/seed) siempre usa la conexión directa:
    // pgBouncer en modo transacción (DATABASE_URL, puerto 6543) no soporta los
    // advisory locks que usa Prisma Migrate. No se usa shadow database porque
    // Supabase no permite CREATE DATABASE con el rol de aplicación.
    url: env<Env>("DIRECT_URL"),
  },
});
