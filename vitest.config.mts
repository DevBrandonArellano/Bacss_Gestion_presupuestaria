import { config } from "dotenv";
import { defineConfig } from "vitest/config";

const runDbTests = process.env.RUN_DB_TESTS === "true";

if (runDbTests) {
  // Los tests de integración corren SOLO contra el Postgres efímero de Docker
  // (`npm run db:test:up` + `db:test:reset`). `override: true` hace que .env.test
  // gane sobre cualquier DATABASE_URL del shell o de .env.local.
  config({ path: ".env.test", override: true, quiet: true });

  // Barrera de seguridad: estos tests crean y borran datos. Si alguna URL no es
  // local (p. ej. una base remota o de producción), se aborta antes de ejecutar nada.
  for (const key of ["DATABASE_URL", "DIRECT_URL"] as const) {
    const value = process.env[key];
    const host = value ? new URL(value).hostname : "";
    if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
      throw new Error(
        `RUN_DB_TESTS=true pero ${key} apunta a "${host || "(vacío)"}". ` +
          "Los tests de BD solo pueden correr contra localhost (ver .env.test y docker-compose.test.yml).",
      );
    }
  }
} else {
  // A diferencia de Next.js, Vitest no carga .env.local solo.
  config({ path: ".env.local", quiet: true });
}

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});
