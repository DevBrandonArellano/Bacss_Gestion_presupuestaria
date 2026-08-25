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
Recharts · Prisma 7 · Supabase (Postgres + Auth) · Zod · Resend · Vitest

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

## Setup local

```bash
npm install
cp .env.example .env.local   # completar con las credenciales de Supabase/Resend
npm run dev
```

> Sin completar `.env.local` con credenciales reales de Supabase, la app compila
> y los tests de dominio pasan, pero el login y cualquier lectura/escritura de
> datos no funcionan. El proyecto Supabase de este repo ya existe
> (`nosbybetdmmkoyvlqomz`) — pedir las credenciales al resto del equipo o crear
> un proyecto propio. Ver [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#k-base-de-datos)
> para el detalle de roles (`app_user` vs. owner) antes de completar
> `DATABASE_URL`/`DIRECT_URL`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción (incluye chequeo de TypeScript) |
| `npm run lint` | ESLint |
| `npm run test` | Tests de dominio (Vitest, `lib/**/*.test.ts`) |
| `npm run test:watch` | Tests en modo watch |
| `npm run db:generate` | Regenera el cliente de Prisma |
| `npm run db:migrate` | Genera a `stdout` el SQL del diff entre la DB real y `schema.prisma` (ver "Crear una migración nueva" abajo) |
| `npm run db:deploy` | Aplica las migraciones pendientes de `prisma/migrations/` (usa `DIRECT_URL`) |
| `npm run db:seed` | Carga datos demo (usuario, organización, categorías, cuenta) |
| `npm run db:studio` | Abre Prisma Studio |

## Estructura

```
app/                      Rutas y páginas (Next.js App Router)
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
    supabase/                  Clientes de Supabase Auth (browser/server)
    auth/                      Resolución de usuario/organización + Server Actions de auth
    repositories/               Un repositorio Prisma por entidad, scoped por organizationId
    <feature>/actions.ts        Server Actions validadas con Zod por módulo
prisma/
  schema.prisma              Modelo de datos completo
  rls-policies.sql           Políticas RLS (aplicar manualmente, ver docs/ARCHITECTURE.md §K)
  seed.ts                    Datos demo
docs/
  ARCHITECTURE.md            Arquitectura aprobada
  PROGRESS.md                Estado de avance y cómo retomar el trabajo
  CHANGELOG.md               Historial cronológico sesión a sesión
```

**Regla de dependencia**: `lib/core` nunca importa de `lib/data`, `app/` ni
`components/`. Todo lo demás puede importar de `lib/core`. Esto es lo que permite
testear el 100% de la lógica financiera sin una base de datos.

## Crear una migración nueva

Prisma 7 + Supabase no soportan `prisma migrate dev` (necesita crear una shadow
database, y el rol de aplicación no tiene permiso). El flujo es generar el SQL a
mano y aplicarlo:

```bash
npm run db:migrate > prisma/migrations/<timestamp>_<nombre>/migration.sql
# revisar el SQL generado antes de aplicarlo
npm run db:deploy
```

`db:migrate` compara la DB real (`DIRECT_URL`) contra `schema.prisma`; `db:deploy`
aplica lo que falte. Nunca editar `prisma/migrations/` a mano ni borrar carpetas ya
aplicadas.

> El CLI de Prisma imprime avisos informativos ("injected env...") en `stdout`
> antes del SQL — revisar el archivo generado y borrar esas líneas si quedaron
> mezcladas antes de aplicar la migración.

## Despliegue en Vercel

El stack se eligió específicamente para Vercel (Next.js nativo, Prisma con driver
adapter compatible con runtime Node, `@prisma/client` y `pg` ya vienen en la lista
de paquetes que Next.js externaliza automáticamente en Server Components/Route
Handlers — no requiere `serverExternalPackages` manual).

**Ya resuelto:**
- `postinstall: prisma generate` en `package.json` — genera el cliente de Prisma
  automáticamente en cada `npm install`, incluido el que corre Vercel al buildear.
- Ningún Route Handler ni página fuerza `runtime = "edge"`, así que Prisma (que
  requiere Node.js) funciona sin configuración adicional. `proxy.ts` (antes
  `middleware.ts`) sí corre en Edge por defecto, pero solo usa `@supabase/ssr`
  (compatible con Edge), no Prisma.

**Checklist antes de desplegar:**
1. En Vercel → Project Settings → Environment Variables, agregar **para los
   entornos Build *y* Runtime** (no solo Runtime): `DATABASE_URL`, `DIRECT_URL`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET` (cualquier
   valor secreto random — Vercel lo reenvía como header `Authorization: Bearer`
   en cada invocación del cron, ver punto 4). Esto es importante porque
   `prisma.config.ts` lanza un error si `DATABASE_URL`/`DIRECT_URL` faltan
   **incluso solo para generar el cliente** (no hace falta que la conexión sea
   válida en build time, pero la variable debe existir).
2. Confirmar que `DATABASE_URL` apunta a la conexión **pooled** de Supabase
   (puerto 6543, `?pgbouncer=true`) usando el rol **`app_user`** (sin
   `BYPASSRLS` — ver `docs/ARCHITECTURE.md` §K), formato
   `app_user.<project-ref>` como usuario. `DIRECT_URL` apunta a la conexión
   **directa** (puerto 5432) con el rol owner (`postgres.<project-ref>`) — la
   usan Prisma Migrate y el seed, nunca el runtime de la app.
3. Correr `npm run db:deploy` (o configurarlo como *Build Command* adicional) para
   aplicar migraciones en producción antes del primer deploy con datos reales.
   Si el schema cambió, aplicar también `npx prisma db execute --file
   prisma/rls-policies.sql` con el rol owner.
4. **Cron de alertas (Fase 9)**: `vercel.json` define un cron cada 6 horas
   (`0 */6 * * *`) que invoca `app/api/cron/alerts/route.ts`, protegido por
   `CRON_SECRET` (punto 1 arriba) — persiste `BudgetAlert` por organización y
   crea `Notification` in-app con anti-spam. Revisar el plan de Vercel: el
   plan Hobby limita la frecuencia de los cron jobs a una vez al día, así que
   en ese plan hay que ajustar el `schedule` (ver `docs/ARCHITECTURE.md` §G/§J).
   Providers reales de Email/WhatsApp siguen pendientes.
5. Opcional: fijar la región de las funciones de Vercel (`regions` en
   `vercel.json`) a la misma región del proyecto Supabase (`us-east-1`) para
   minimizar latencia — no configurado todavía.

## Tests

```bash
npm run test
```

65 tests cubren `lib/core/` con los ejemplos numéricos exactos del brief original
(proyecciones, umbrales, redistribuciones, variaciones) y los casos extremos
(presupuesto en 0, primer/último día del período, meses de 28 días, etc.). Los
10 tests de integración contra la DB real (`lib/data/__tests__/`) — aislamiento
RLS, agregación del dashboard, redistribución (incluye disponible real) y
persistencia de alertas — se saltan automáticamente sin base de datos;
activarlos con `RUN_DB_TESTS=true npm run test` una vez conectado a Supabase.
**Nota**: salvo `alerts-repository.test.ts`, estos tests de integración no
limpian lo que crean — corren contra el mismo proyecto Supabase que dev/prod
(ver `docs/PROGRESS.md`, "Bloqueadores activos"). No
corren en CI (`.github/workflows/ci.yml` no tiene una DB real) — correrlos a mano
después de tocar `prisma/schema.prisma` o cualquier repositorio.
