import { config as loadEnv } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Next.js usa .env.local para desarrollo; Prisma CLI ya no carga .env automáticamente.
loadEnv({ path: ".env.local" });
loadEnv();

type Env = {
  DATABASE_URL: string;
  DIRECT_URL: string;
};

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // DATABASE_URL: conexión pooled (pgbouncer) de Supabase, usada por `migrate deploy`.
    url: env<Env>("DATABASE_URL"),
    // DIRECT_URL: conexión directa de Supabase, usada para la shadow database de `migrate dev`.
    shadowDatabaseUrl: env<Env>("DIRECT_URL"),
  },
});
