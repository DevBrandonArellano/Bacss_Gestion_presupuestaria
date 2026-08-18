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

> Sin un proyecto Supabase real, la app compila y los tests de dominio pasan, pero
> el login y cualquier lectura/escritura de datos no funcionan. Ver
> [`docs/PROGRESS.md`](docs/PROGRESS.md#bloqueadores-activos) para los pasos
> exactos de conexión.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción (incluye chequeo de TypeScript) |
| `npm run lint` | ESLint |
| `npm run test` | Tests de dominio (Vitest, `lib/**/*.test.ts`) |
| `npm run test:watch` | Tests en modo watch |
| `npm run db:generate` | Regenera el cliente de Prisma |
| `npm run db:migrate` | Crea/aplica migraciones (requiere `DATABASE_URL`/`DIRECT_URL`) |
| `npm run db:deploy` | Aplica migraciones en producción (sin generar nuevas) |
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
  rls-policies.sql           Políticas RLS (aplicar manualmente, ver docs/PROGRESS.md)
  seed.ts                    Datos demo
docs/
  ARCHITECTURE.md            Arquitectura aprobada
  PROGRESS.md                 Estado de avance y cómo retomar el trabajo
```

**Regla de dependencia**: `lib/core` nunca importa de `lib/data`, `app/` ni
`components/`. Todo lo demás puede importar de `lib/core`. Esto es lo que permite
testear el 100% de la lógica financiera sin una base de datos.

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
   `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`. Esto es importante porque
   `prisma.config.ts` lanza un error si `DATABASE_URL`/`DIRECT_URL` faltan
   **incluso solo para generar el cliente** (no hace falta que la conexión sea
   válida en build time, pero la variable debe existir).
2. Confirmar que `DATABASE_URL` apunta a la conexión **pooled** de Supabase
   (puerto 6543, `?pgbouncer=true`) y `DIRECT_URL` a la conexión **directa**
   (puerto 5432) — Prisma Migrate necesita la directa para la shadow database.
3. Correr `npm run db:deploy` (o configurarlo como *Build Command* adicional) para
   aplicar migraciones en producción antes del primer deploy con datos reales.
4. **Pendiente (Fase 9 del roadmap, ver `docs/PROGRESS.md`)**: no existe todavía
   ni `vercel.json` ni el Route Handler del cron — el motor de alertas
   (`lib/core/alerts/`) está listo y testeado, pero nada lo invoca todavía en
   producción. Cuando se implemente, irá como `vercel.json` con `crons` apuntando
   a un Route Handler protegido por `CRON_SECRET`.
5. Opcional: fijar la región de las funciones de Vercel (`regions` en
   `vercel.json`) a la misma región del proyecto Supabase para minimizar latencia
   — no configurado todavía porque aún no existe el proyecto Supabase real.

## Tests

```bash
npm run test
```

58 tests cubren `lib/core/` con los ejemplos numéricos exactos del brief original
(proyecciones, umbrales, redistribuciones, variaciones) y los casos extremos
(presupuesto en 0, primer/último día del período, meses de 28 días, etc.). El test
de aislamiento RLS (`lib/data/__tests__/rls-isolation.test.ts`) se salta
automáticamente sin base de datos — activarlo con `RUN_DB_TESTS=true npm run test`
una vez conectado a Supabase.
