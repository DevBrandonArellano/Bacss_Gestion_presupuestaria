# Arquitectura — Gestión Presupuestaria

> Este documento es la arquitectura aprobada del proyecto (equivalente al "Primer
> Entregable" del brief original, secciones A-P). Vive en el repo para no depender
> de archivos externos de sesiones de IA. Si cambia una decisión de arquitectura,
> actualízalo aquí.

## Contexto

Plataforma web para gestionar presupuestos, gastos, categorías, subcategorías y
alertas financieras. Empieza como herramienta de finanzas personales, con la
arquitectura pensada desde el día uno para evolucionar a un SaaS multiempresa
(multi-tenant, roles, aprobaciones, forecast departamental).

Decisiones tomadas:
- **Auth + DB**: Supabase (Postgres + Supabase Auth) como proveedor único.
- **Modelo de transacciones**: `Income` y `Expense` como entidades separadas (no una
  tabla `Transaction` unificada). `Transfer` se modela aparte porque no es ni
  ingreso ni gasto.
- **Email transaccional**: Resend.
- **Moneda base**: USD.
- **ORM**: Prisma (con driver adapter `@prisma/adapter-pg`, requerido desde Prisma 7).

## A. Resumen del sistema

El usuario define un **presupuesto** por período (mensual/trimestral/anual/
personalizado), lo distribuye en **categorías** y **subcategorías**, registra
**ingresos** y **gastos** contra cuentas reales, y el sistema calcula en todo
momento: cuánto se gastó, cuánto queda disponible, cuánto se proyecta gastar al
cierre del período, y genera **alertas** y **recomendaciones explicables** (nunca
decisiones automáticas) cuando detecta riesgo de sobregasto o presupuesto
subutilizado. Todo el cálculo financiero es determinístico (sin IA); la IA queda
reservada para explicar/resumir en fases futuras.

La arquitectura separa desde el inicio: cálculo financiero (motor de
presupuestos), reglas de alerta (motor de alertas), motor de recomendaciones, y
notificaciones (in-app/email/WhatsApp) — cada uno desacoplado para poder escalar
a multiusuario/multiempresa sin reescribir el core.

## B. Arquitectura técnica

```
Next.js App (Vercel)
├─ Frontend: App Router + React + shadcn/ui + Recharts
├─ Backend: Server Actions (mutaciones) + Route Handlers (webhooks, cron, exports)
├─ Capa de dominio (lib/core/*): pure TypeScript, sin Next ni Prisma
│    BudgetEngine · BudgetAlertEngine · RecommendationEngine · NotificationService
├─ Capa de datos (lib/data/*): Prisma + Supabase Auth + repositorios
└─ Vercel Cron → evalúa alertas/proyecciones periódicamente (Fase 9, pendiente)
        ↓
Supabase Postgres (RLS activo, aislamiento por organización)
```

- **Frontend**: Next.js (App Router) + React + TypeScript + Tailwind + shadcn/ui +
  Recharts. SSR para dashboard/reportes, client components para formularios.
- **Backend**: dentro del mismo proyecto Next.js. La capa de dominio (`lib/core/*`)
  es TypeScript puro sin dependencias de Next, así que si más adelante se necesita
  un servicio separado, se extrae sin reescribir lógica.
- **Base de datos**: Supabase Postgres. Row Level Security (RLS) como segunda capa
  de aislamiento, además del filtro `organizationId` en cada query de la app.
- **Autenticación**: Supabase Auth (email/password). La sesión se valida en
  `proxy.ts` (antes `middleware.ts`, renombrado en Next.js 16).
- **Cron / jobs programados**: Vercel Cron Jobs invocando Route Handlers protegidos
  por un secret (`CRON_SECRET`). Pendiente de implementar (Fase 9).
- **Servicios externos**: Resend (email), WhatsApp Business Platform / Meta Cloud
  API (fase posterior al MVP).

## C. Stack

| Capa | Elección | Por qué |
|---|---|---|
| Framework | Next.js 16 (App Router) | SSR + Server Actions + Route Handlers + despliegue nativo en Vercel. |
| Lenguaje | TypeScript estricto | Los cálculos financieros deben ser verificables. |
| UI | Tailwind CSS + shadcn/ui (Base UI) | Componentes accesibles, look profesional tipo SaaS. |
| Gráficos | Recharts | Suficiente para los gráficos del dashboard/reportes. |
| Base de datos | Supabase Postgres | Auth + Postgres + Storage + RLS en un solo proveedor. |
| ORM | Prisma 7 (`@prisma/adapter-pg`) | `Decimal` nativo para montos, migraciones declarativas, buen soporte de jerarquías y multi-tenancy. |
| Auth | Supabase Auth | Se combina con `Membership`/roles propios para el modo empresa. |
| Validación | Zod | En el borde de cada Server Action. |
| Email | Resend | Buena DX, templates React Email. |
| WhatsApp | Meta WhatsApp Business Cloud API (oficial) | Única opción que no arriesga bloqueo de cuenta. |
| Cron | Vercel Cron Jobs | Nativo, suficiente para esta escala. |
| Deploy | Vercel | — |
| Testing | Vitest (dominio) | Funciones puras, sin mocks de DB. |

## D. Modelo de datos

Ver `prisma/schema.prisma` — es la fuente de verdad. Resumen de entidades:

`User`, `Organization`, `Membership` (multi-tenant desde el día 1: todo cuelga de
`organizationId`, nunca directamente de `userId`) · `Account` (con distinción
conceptual tarjeta de crédito vs. débito) · `PaymentMethod` · `Category`
(self-relation `parentCategoryId`, jerarquía de 2 niveles, `kind` EXPENSE/INCOME) ·
`Budget` + `Budget2CategoryAllocation` (FIXED/PERCENTAGE/FLEXIBLE/UNLIMITED) +
`BudgetVersion` (historial de cambios) · `Expense` / `Income` / `Transfer`
(entidades separadas, ver decisión arriba) · `RecurringRule` · `CategoryRule`
(auto-categorización) · `BudgetReallocation` · `FinancialGoal` · `Scenario` ·
`AlertRule` / `BudgetAlert` · `Recommendation` · `NotificationPreference` /
`Notification` · `AuditLog`.

Reglas de integridad clave:
- Todo monto es `Decimal(14,2)` en la base de datos; en `lib/core` se opera en
  **centavos enteros** (`lib/core/money.ts`) para nunca depender de floats.
- La suma de `Budget2CategoryAllocation` vs `Budget.totalAmount` se valida en la
  capa de dominio (`validateAllocations`), no solo en DB.
- RLS: cada tabla de negocio tiene policy por `organization_id` (ver
  `prisma/rls-policies.sql`).

## E. Multi-tenancy

Cada usuario personal tiene una `Organization` tipo `PERSONAL` con un único
`Membership` (rol `OWNER`) creada automáticamente al autenticarse por primera vez
(`lib/data/auth/get-current-user-context.ts`) — invisible para el usuario, pero ya
modela la relación N:M que se necesita para empresas. Activar "modo empresa" es
cambiar `type` a `BUSINESS` y habilitar invitar más `Membership` con roles
(`ADMIN`, `FINANCE`, `MANAGER`, `EMPLOYEE`, `VIEWER`) — no requiere cambio de
esquema.

## F. Motor de presupuestos (`lib/core/budget-engine.ts`)

Funciones puras, sin acceso a DB:
- `computeCategoryStatus` → presupuestado / gastado / comprometido / disponible /
  disponible real / % usado / estado (NORMAL/ATTENTION/RISK/EXCEEDED).
- `projectClosingSpend` → proyección lineal (ritmo actual extrapolado) + gastos
  comprometidos conocidos.
- `computeVariance`, `computeDailyAllowance`, `computePercentTimeElapsed`,
  `computeSpendingVelocity`, `validateAllocations`.

Umbrales de estado configurables (`lib/core/budget-status.ts`), nunca hardcodeados.

## G. Motor de alertas (`lib/core/alerts/budget-alert-engine.ts`)

4 reglas independientes: `THRESHOLD` (cruce de umbral), `PROJECTION` (proyección
supera el presupuesto), `VELOCITY` (% usado se desvía del % tiempo transcurrido),
`IDLE` (bajo uso sostenido con pocos días restantes). Anti-spam vía `dedupeKey` +
`shouldNotify` — solo renotifica si el "bucket" cambió.

**Pendiente**: wiring a un cron job que evalúe todas las organizaciones y persista
`BudgetAlert` (Fase 9).

## H. Motor de recomendaciones (`lib/core/recommendations/recommendation-engine.ts`)

Detecta: riesgo de sobrepresupuesto, bajo uso sostenido, gasto acelerado vs.
histórico, oportunidades de redistribución (empareja categorías en riesgo con
categorías donantes y sugiere un monto acotado). Cada recomendación explica
`whatDetected` / `why` / `suggestion`. Guardrail: nunca sugiere mover dinero
automáticamente ni recomienda productos financieros — solo "podrías revisar...".

## I. WhatsApp (pendiente, Fase 13)

`NotificationService` (`lib/core/notifications/*`) ya está desacoplado por diseño
(Open/Closed): agregar un `WhatsAppNotificationProvider` no requiere tocar el
servicio. Implementación real vía WhatsApp Business Platform (Meta Cloud API,
templates pre-aprobados, opt-in explícito) queda para después del MVP.

## J. Vercel

Cron Jobs (`vercel.json` → `crons`) invocando un Route Handler protegido con
`CRON_SECRET` — pendiente de implementar. Runtime Node (no Edge) porque Prisma lo
requiere.

## K. Base de datos

Supabase Postgres. RLS activo desde el primer schema (`prisma/rls-policies.sql`),
usando una variable de sesión (`app.current_organization_id`) fijada por
transacción (`lib/data/with-org-context.ts`) — funciona con conexiones de Prisma,
a diferencia de depender solo de `auth.uid()`. **Importante**: el rol de
`DATABASE_URL` no debe tener `BYPASSRLS` ni ser owner de las tablas.

## L. Seguridad

Aislamiento por `organizationId` en cada query (nunca confiar en uno que venga del
cliente) + RLS como segunda barrera. Autorización por rol en modo empresa
(pendiente, Fase 20). Validación con Zod en cada Server Action. Prisma parametriza
queries (sin SQL crudo). Secrets solo en variables de entorno.

## M. MVP

**Incluido**: Auth, organización personal automática, CRUD de Categorías/
Subcategorías, Presupuestos con validación de asignación, Cuentas/Gastos/Ingresos/
Transferencias, Dashboard con cálculos reales, gráficos, recomendaciones.

**Pendiente**: motor de alertas conectado a cron + notificaciones (Email/WhatsApp),
objetivos financieros, escenarios, reportes exportables, importación bancaria,
modo empresa completo, auditoría, billing/SaaS.

## N. Roadmap por fases

Ver el detalle completo (objetivos, entregables, tests, criterio de salida de las
24 fases) en `docs/PROGRESS.md`, que además indica qué fase está completa, en
curso o pendiente.

## O. Riesgos

- Proyección lineal simple puede generar desconfianza → documentar la metodología
  en la UI, dejar `ProjectionEngine` abierto a metodologías más avanzadas.
- Acoplamiento a Supabase (Auth+DB+Storage) → mitigado manteniendo `lib/core`
  independiente; solo `lib/data` toca Supabase.
- `Income`/`Expense` separados complica "todos los movimientos de una cuenta" →
  mitigado con una vista `AccountLedgerView` (UNION), pendiente de crear.
- RLS mal configurado es el riesgo de seguridad más alto en multi-tenant → mitigar
  con tests de aislamiento automatizados (`lib/data/__tests__/rls-isolation.test.ts`,
  actualmente `skip` hasta tener una DB real).

## P. Decisiones pendientes

- Proyecto de Supabase real: falta crearlo y compartir `DATABASE_URL`/`DIRECT_URL`.
- Nombre definitivo del proyecto/dominio para Vercel.
