/**
 * Prepara una base Postgres LOCAL para la app: migraciones (`prisma migrate
 * deploy`, con historial igual que en producción) + RLS + rol `app_user`.
 *
 *   tsx scripts/db/bootstrap.ts --env .env.local            # desarrollo (conserva datos)
 *   tsx scripts/db/bootstrap.ts --env .env.test --reset     # tests (borra todo antes)
 *
 * Guardrail: se niega a correr si DIRECT_URL o DATABASE_URL no apuntan a
 * localhost. Las bases remotas se gestionan con su propio pipeline (IaC).
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import pg from "pg";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

function parseArgs(argv: string[]) {
  const envIndex = argv.indexOf("--env");
  const envFile = envIndex >= 0 ? argv[envIndex + 1] : undefined;
  if (!envFile) throw new Error("Uso: tsx scripts/db/bootstrap.ts --env <archivo> [--reset]");
  return { envFile, reset: argv.includes("--reset") };
}

function requireLocalUrl(name: string): URL {
  const raw = process.env[name];
  if (!raw) throw new Error(`Falta ${name} en el archivo de entorno.`);
  const url = new URL(raw);
  if (!LOCAL_HOSTS.includes(url.hostname)) {
    throw new Error(`Rechazado: ${name} apunta a "${url.hostname}", no a localhost.`);
  }
  return url;
}

const quoteIdent = (value: string) => `"${value.replace(/"/g, '""')}"`;
const quoteLiteral = (value: string) => `'${value.replace(/'/g, "''")}'`;
const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), "utf8");

async function connectWithRetry(connectionString: string): Promise<pg.Client> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 40; attempt++) {
    const client = new pg.Client({ connectionString });
    try {
      await client.connect();
      return client;
    } catch (error) {
      lastError = error;
      await client.end().catch(() => {});
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Postgres no responde (¿levantaste el contenedor?): ${String(lastError)}`);
}

async function main() {
  const { envFile, reset } = parseArgs(process.argv.slice(2));
  config({ path: envFile, override: true, quiet: true });

  const directUrl = requireLocalUrl("DIRECT_URL");
  const appUrl = requireLocalUrl("DATABASE_URL");
  const appRole = decodeURIComponent(appUrl.username);
  const appPassword = decodeURIComponent(appUrl.password);
  if (!appRole || !appPassword) throw new Error("DATABASE_URL debe incluir usuario y contraseña del rol de aplicación.");

  const client = await connectWithRetry(directUrl.toString());
  try {
    if (reset) {
      await client.query("drop schema if exists public cascade; drop schema if exists app cascade; create schema public;");
    }
  } finally {
    await client.end();
  }

  // Node + el CLI de Prisma directo (sin `npx` ni shell): igual en Windows y
  // Linux, y sin concatenar argumentos en una línea de shell.
  const prismaCli = join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  const migrate = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DIRECT_URL: directUrl.toString() },
  });
  if (migrate.status !== 0) throw new Error("prisma migrate deploy falló.");

  const admin = await connectWithRetry(directUrl.toString());
  try {
    await admin.query(read("prisma", "rls-policies.sql"));
    const exists = await admin.query("select 1 from pg_roles where rolname = $1", [appRole]);
    const verb = exists.rowCount ? "alter" : "create";
    await admin.query(
      `${verb} role ${quoteIdent(appRole)} with login password ${quoteLiteral(appPassword)} nosuperuser nobypassrls`,
    );
    await admin.query(read("scripts", "db", "app-user.sql").replaceAll("app_user", quoteIdent(appRole)));
    console.log(`Base lista (${envFile}${reset ? ", reseteada" : ""}): migraciones + RLS + rol ${appRole}.`);
  } finally {
    await admin.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
