import { config } from "dotenv";
import { defineConfig } from "vitest/config";

// A diferencia de Next.js, Vitest no carga .env.local solo — sin esto,
// `RUN_DB_TESTS=true npm run test` corre con DATABASE_URL/DIRECT_URL
// undefined y los tests de integración fallan con un error de conexión.
config({ path: ".env.local", quiet: true });

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});
