# Gestión Presupuestaria

Plataforma web de gestión, control y optimización de presupuestos. Empieza como
herramienta de finanzas personales — presupuestos jerárquicos, categorías y
subcategorías, gastos, ingresos, alertas de consumo y recomendaciones
explicables — con la arquitectura pensada desde el día uno para evolucionar a un
SaaS multiempresa (multi-tenant, roles, aprobaciones, forecast departamental).

📄 **Documentación del proyecto:**
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — arquitectura aprobada: stack,
  modelo de datos, motores de cálculo/alertas/recomendaciones, seguridad, riesgos.
- [`docs/PROGRESS.md`](docs/PROGRESS.md) — **estado actual**: qué fase del roadmap
  está hecha, qué falta, bloqueadores activos y cómo retomar el trabajo.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — historial cronológico de qué se hizo
  cada sesión.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS · shadcn/ui (Base UI) ·
Recharts · Prisma 7 · PostgreSQL 17 · Better Auth · Zod · Resend · Vitest ·
Docker

Sin servicios gestionados de terceros para datos ni identidad: la base de datos
y la autenticación viven en nuestro propio Postgres.

## Principios de diseño

- **Cálculos financieros determinísticos**: todo lo que involucra dinero (montos,
  porcentajes, proyecciones, alertas) vive en `lib/core/` como funciones puras,
  testeadas con casos numéricos exactos — nunca IA para matemáticas.
- **Multi-tenant desde el inicio**: toda entidad de negocio cuelga de
  `organizationId`. Un usuario personal es, para el modelo de datos, una
  organización de un solo miembro — así el modo empresa no requiere cambiar el
  esquema.
- **Nunca decisiones financieras automáticas**: el motor de recomendaciones
  sugiere, nunca mueve dinero ni recomienda productos financieros. Toda
  redistribución requiere confirmación explícita del usuario.
- **Dinero sin floats**: `lib/core/money.ts` opera en centavos enteros.
- **Nada se da por terminado sin pasar `npm run verify`** (ver "Bucle de
  verificación").

## Setup local

Requisitos: Node.js 22+ y Docker.

```bash
npm install
cp .env.example .env.local      # y completar BETTER_AUTH_SECRET (ver el comentario del archivo)
npm run db:up                   # Postgres 17 en Docker (puerto 54320)
npm run db:reset                # migraciones + RLS + rol app_user + seed
npm run dev
```

Entra con el usuario demo `demo@gestion-presupuestaria.local` / `demo-password`
(configurable con `SEED_DEMO_PASSWORD`). Sin `RESEND_API_KEY`, el enlace para
confirmar una cuenta nueva se imprime en la consola del servidor.

## Bucle de verificación

```bash
npm run verify
```

Lint → tipos (`next typegen && tsc`) → levanta un Postgres **efímero** de tests
(Docker, puerto 54329, en memoria) → lo recrea con migraciones + RLS + `app_user`
→ corre todos los tests, incluidos los de integración y aislamiento RLS → build.
Es el bucle que debe pasar cualquier cambio (humano o agente) antes de darse por
terminado.

Guardrails: los tests de BD (`RUN_DB_TESTS=true`) solo aceptan URLs de
`localhost` (`vitest.config.mts`), y `scripts/db/bootstrap.ts` y el seed se niegan
a correr contra una base remota.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | Genera los tipos de rutas de Next y corre `tsc` |
| `npm run test` | Tests de dominio (sin base de datos) |
| `npm run test:db` | Todos los tests, incluidos los de integración (requiere la BD de tests) |
| `npm run verify` | Bucle completo (ver arriba) |
| `npm run db:up` / `db:down` | Levanta / detiene el Postgres de desarrollo |
| `npm run db:setup` | Aplica migraciones + RLS + rol `app_user` (conserva datos) |
| `npm run db:reset` | Borra la base de desarrollo, la recrea y carga el seed |
| `npm run db:test:up` / `db:test:reset` / `db:test:down` | Lo mismo para la base efímera de tests |
| `npm run db:migrate` | Imprime el SQL del diff entre la base (`DIRECT_URL`) y `schema.prisma` |
| `npm run db:deploy` | Aplica migraciones pendientes (`prisma migrate deploy`) |
| `npm run db:seed` | Datos demo (solo en bases locales) |
| `npm run db:seed:alertas` | Datos demo + escenario determinista: Alimentación en riesgo (90%) y Transporte con margen → alertas y redistribución sugerida (re-ejecutable) |
| `npm run db:studio` | Prisma Studio |

## Estructura

```
app/                      Rutas y páginas (Next.js App Router)
  api/auth/[...all]/        Endpoints de Better Auth (p. ej. verificación de email)
  api/cron/alerts/          Cron de alertas (protegido por CRON_SECRET)
components/
  ui/                      Primitivos de shadcn (Button, Input, Select, ...)
  <feature>/                Componentes de cada módulo (dashboard, budgets, ...)
lib/
  core/                     Dominio puro — SIN Next, SIN Prisma, SIN red
    budget-engine.ts          Estado de categoría, proyección, variación, validación de asignaciones
    budget-status.ts          Umbrales configurables NORMAL/ATTENTION/RISK/EXCEEDED
    money.ts                  Aritmética monetaria en centavos enteros
    alerts/                    Motor de alertas (THRESHOLD/PROJECTION/VELOCITY/IDLE) + anti-spam
    recommendations/           Motor de recomendaciones explicables
    notifications/             Abstracción NotificationProvider / NotificationService
  data/                     Acceso a datos y adaptadores externos
    prisma.ts                  Cliente Prisma singleton (driver adapter @prisma/adapter-pg)
    with-org-context.ts        Fija la variable de sesión para RLS por transacción
    auth/                      Better Auth (auth.ts), Server Actions de login/registro, contexto de usuario
    repositories/               Un repositorio Prisma por entidad, scoped por organizationId
    <feature>/actions.ts        Server Actions validadas con Zod por módulo
prisma/
  schema.prisma              Modelo de datos completo (incluye tablas de auth)
  migrations/                Migraciones SQL versionadas
  rls-policies.sql           Políticas RLS (idempotente; la aplica scripts/db/bootstrap.ts)
  seed.ts                    Datos demo
scripts/db/                 bootstrap.ts (migraciones + RLS + app_user) y permisos del rol
docker-compose.yml          Postgres de desarrollo
docker-compose.test.yml     Postgres efímero de tests
docs/
  ARCHITECTURE.md            Arquitectura aprobada
  PROGRESS.md                Estado de avance y cómo retomar el trabajo
  CHANGELOG.md               Historial cronológico sesión a sesión
  adr/, platform/            Decisiones y plan de la plataforma (gateway, colas, observabilidad)
```

**Regla de dependencia**: `lib/core` nunca importa de `lib/data`, `app/` ni
`components/`. Todo lo demás puede importar de `lib/core`. Esto es lo que permite
testear el 100% de la lógica financiera sin una base de datos.

## Crear una migración nueva

```bash
npm run db:test:up && npm run db:test:reset      # base con todas las migraciones actuales
DIRECT_URL="postgresql://postgres:postgres@localhost:54329/gestion_test" \
  npm run --silent db:migrate > prisma/migrations/<n>_<nombre>/migration.sql
# revisar el SQL generado, luego:
npm run verify
```

`db:migrate` compara la base contra `schema.prisma` y emite solo la diferencia.
Nunca editar ni borrar migraciones ya aplicadas. **Toda tabla nueva con
`organizationId` debe agregarse a `prisma/rls-policies.sql`** (ver
`docs/ARCHITECTURE.md` §K) con su test de aislamiento.

## Variables de entorno

Ver `.env.example` (comentado). Resumen: `DATABASE_URL` (rol `app_user`, sin
`BYPASSRLS`), `DIRECT_URL` (rol owner, solo migraciones/seed),
`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`,
`CRON_SECRET`.

## Despliegue

El destino de despliegue (contenedores con Nginx, API Gateway, Redis, workers y
Terraform) se define en `docs/adr/` y `docs/platform/PLAN.md`. En cualquier
destino: aplicar `npm run db:deploy` + `prisma/rls-policies.sql` con el rol owner,
crear el rol `app_user` sin `BYPASSRLS` con los permisos de `scripts/db/app-user.sql`,
y en producción `RESEND_API_KEY` es obligatoria (sin ella el registro falla a
propósito, en vez de crear cuentas que nunca pueden confirmarse).

## Tests

83 tests: los de `lib/core/` cubren los ejemplos numéricos exactos del brief
(proyecciones, umbrales, redistribuciones, variaciones y casos extremos); los de
`lib/data/__tests__/` (aislamiento RLS, agregación del dashboard, redistribución,
persistencia de alertas) corren contra el Postgres efímero con `npm run test:db`
o `npm run verify`.
