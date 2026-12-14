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
- **Auth + DB** (2026-12-04, reemplaza a Supabase): PostgreSQL propio
  (Docker en local) + **Better Auth** sobre esa misma base. Sin proveedor
  externo de identidad ni de datos: usuarios, sesiones y credenciales viven en
  nuestras tablas. Motivo: la plataforma se despliega en infraestructura propia
  (Nginx, API Gateway, Redis, Terraform — ver `docs/adr/`) y no se acepta deuda
  técnica ni dependencia de un tercero para la identidad.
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
├─ Capa de datos (lib/data/*): Prisma + Better Auth + repositorios
└─ Vercel Cron → evalúa alertas/proyecciones periódicamente (Fase 9, pendiente)
        ↓
PostgreSQL 17 (RLS activo, aislamiento por organización)
```

- **Frontend**: Next.js (App Router) + React + TypeScript + Tailwind + shadcn/ui +
  Recharts. SSR para dashboard/reportes, client components para formularios.
- **Backend**: dentro del mismo proyecto Next.js. La capa de dominio (`lib/core/*`)
  es TypeScript puro sin dependencias de Next, así que si más adelante se necesita
  un servicio separado, se extrae sin reescribir lógica.
- **Base de datos**: PostgreSQL propio. Row Level Security (RLS) como segunda capa
  de aislamiento, además del filtro `organizationId` en cada query de la app.
- **Autenticación**: Better Auth (`lib/data/auth/auth.ts`), email/password con
  confirmación de email obligatoria (enlace por Resend). La sesión se valida en
  `proxy.ts` (runtime Node en Next.js 16) y en `getCurrentUserContext`; la
  cookie de sesión va firmada con `BETTER_AUTH_SECRET` y tiene un *cookie
  cache* de 5 minutos para no consultar la base en cada request (una sesión
  revocada puede seguir válida hasta 5 minutos).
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
| Tema | next-themes | Toggle claro/oscuro + detección de `prefers-color-scheme`; los estilos `.dark` ya existían en `globals.css`. |
| Gráficos | Recharts | Suficiente para los gráficos del dashboard/reportes. |
| Base de datos | PostgreSQL 17 (propio) | RLS nativo, sin dependencia de proveedor; mismo motor en local (Docker), tests (efímero) y producción. |
| ORM | Prisma 7 (`@prisma/adapter-pg`) | `Decimal` nativo para montos, migraciones declarativas, buen soporte de jerarquías y multi-tenancy. |
| Auth | Better Auth (Prisma adapter) | Open source, guarda todo en nuestro Postgres; se combina con `Membership`/roles propios para el modo empresa. |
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
- Los ids (`id`, `organizationId`, `userId`, ...) son `String @default(uuid())`
  **sin** `@db.Uuid`, así que Postgres los guarda como `TEXT`. Prisma tampoco
  define `@map` por campo, así que las columnas quedan camelCase
  (`"organizationId"`, no `organization_id`) — hay que citarlas en SQL crudo.
- RLS: cada tabla de negocio tiene policy por `"organizationId"` (ver
  `prisma/rls-policies.sql` y §K). **Toda entidad nueva del schema debe
  agregarse a esa lista** — no hay nada que lo fuerce automáticamente.

## E. Multi-tenancy

Cada usuario personal tiene una `Organization` tipo `PERSONAL` con un único
`Membership` (rol `OWNER`) creada la primera vez que se autentica
(`lib/data/auth/ensure-user-provisioned.ts`, llamado desde signIn/signUp/el
callback de confirmación — nunca desde el camino de lectura, ver §K) — invisible
para el usuario, pero ya modela la relación N:M que se necesita para empresas.
Activar "modo empresa" es cambiar `type` a `BUSINESS` y habilitar invitar más
`Membership` con roles (`ADMIN`, `FINANCE`, `MANAGER`, `EMPLOYEE`, `VIEWER`) — no
requiere cambio de esquema.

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

**Conectado a UI**: `lib/data/repositories/insights-repository.ts` →
`computeBudgetAlerts()` lo invoca con el `DashboardSummary` del presupuesto
activo y `components/dashboard/alerts-panel.tsx` lo muestra en el dashboard —
recalculado en cada carga de página, no persistido.

**Cron y persistencia (Fase 9, cerrado 2026-08-21)**:
`lib/data/repositories/alerts-repository.ts` (`syncBudgetAlerts`) corre las 4
reglas contra el presupuesto activo de una organización y persiste el
resultado en `BudgetAlert`, con anti-spam vía `dedupeKey` (compuesto como
`${allocationId}:${dedupeKey del motor}`, ya que el dedupeKey del motor por sí
solo no distingue categorías) — solo crea una `Notification` (canal `INAPP`,
únicas notificaciones reales conectadas hoy) cuando el bucket es nuevo o se
reabre tras haber estado `RESOLVED`; si una alerta activa deja de dispararse,
la marca `RESOLVED` automáticamente. `app/api/cron/alerts/route.ts` (protegido
por `CRON_SECRET`, ver §J) itera todas las organizaciones — cada una en su
propia transacción vía `withOrgContext`, igual que cualquier repositorio — y
`vercel.json` lo invoca una vez al día (12:00 UTC: el plan Hobby de Vercel
no admite crons más frecuentes).
**Pendiente**: providers reales de Email/WhatsApp (`NotificationService` ya
está desacoplado — ver §I — pero no hay un `NotificationProvider` conectado a
Resend todavía) y probar el flujo en un navegador real.

## H. Motor de recomendaciones (`lib/core/recommendations/recommendation-engine.ts`)

Detecta: riesgo de sobrepresupuesto, bajo uso sostenido, gasto acelerado vs.
histórico, oportunidades de redistribución (empareja categorías en riesgo con
categorías donantes y sugiere un monto acotado). Cada recomendación explica
`whatDetected` / `why` / `suggestion`. Guardrail: nunca sugiere mover dinero
automáticamente ni recomienda productos financieros — solo "podrías revisar...".

**Monto de la redistribución** (corregido el 2026-12-04): el mínimo X que deja
a la categoría en riesgo por debajo del umbral, `gastado / (asignado + X) <
risk%` — no `gastado − risk% × asignado`, que ignora que mover dinero también
sube lo asignado y dejaba la categoría todavía en RISK. Tope: lo que la
donante puede ceder sin entrar ella misma en riesgo, `gastado / (asignado − X)
< risk%`; se elige la donante NORMAL con más capacidad. Si el tope no alcanza,
la sugerencia es parcial (mejora, pero no resuelve del todo).

**Porcentajes en pantalla**: siempre con `displayPercent` (`lib/core/percent.ts`),
que trunca — 84.99% se muestra "84%" — para que el número visible no cruce un
umbral que el estado no cruzó. Los estados (`resolveBudgetStatus`) usan el valor
exacto. No usar `Math.round` para mostrar porcentajes.

**Conectado a UI, con acción real**: `computeBudgetRecommendations()`
(`insights-repository.ts`) lo invoca igual que el motor de alertas.
`components/dashboard/recommendations-panel.tsx` lo muestra; cuando la
recomendación es `REALLOCATION_OPPORTUNITY` con `allocationId` conocido para
ambas categorías, ofrece un botón "Aplicar redistribución"
(`apply-reallocation-button.tsx`, confirmación de dos pasos) que llama a la
Server Action `applyReallocationAction` →
`lib/data/repositories/reallocation-repository.ts`, la cual mueve el monto
entre las dos `Budget2CategoryAllocation` y registra un `BudgetReallocation` +
un `AuditLog` en la misma transacción. El guardrail de "nunca automático" se
cumple porque la única forma de ejecutar esto es la confirmación explícita del
usuario en el botón — el motor en sí nunca escribe en la base de datos.
La validación de monto usa el *disponible real* de la donante (asignado −
gastado en el período del presupuesto vigente, vía `tx.expense.aggregate`),
no solo lo asignado — así que un gasto registrado entre que se generó la
sugerencia y se confirma la redistribución sí se re-verifica.

## I. WhatsApp (pendiente, Fase 23)

`NotificationService` (`lib/core/notifications/*`) ya está desacoplado por diseño
(Open/Closed): agregar un `WhatsAppNotificationProvider` no requiere tocar el
servicio. Implementación real vía WhatsApp Business Platform (Meta Cloud API,
templates pre-aprobados, opt-in explícito) queda para después del MVP.

## J. Vercel

Cron Jobs diarios (`vercel.json` → `crons`): `app/api/cron/alerts/route.ts`
(12:00 UTC) y `app/api/cron/recurring/route.ts` (11:00 UTC), protegidos con
`CRON_SECRET` (Vercel lo manda como header `Authorization: Bearer`
en cada invocación — sin la variable configurada, la ruta rechaza todo con 401
en vez de quedar abierta). Runtime Node (no Edge) porque Prisma lo requiere.
`proxy.ts` excluye `/api/*` de su matcher a propósito: las rutas de API se
autentican solas (nunca con la cookie de sesión de usuario).

## K. Base de datos

PostgreSQL 17. RLS activo (`prisma/rls-policies.sql`, idempotente), usando una
variable de sesión (`app.current_organization_id`) fijada por transacción
(`lib/data/with-org-context.ts`) — funciona con cualquier conexión de Prisma,
sin depender de un proveedor de identidad.

**Entornos**: desarrollo en `docker-compose.yml` (puerto 54320, persistente);
tests en `docker-compose.test.yml` (puerto 54329, en memoria, se recrea en cada
`npm run verify`). `scripts/db/bootstrap.ts` aplica migraciones
(`prisma migrate deploy`) + RLS + rol `app_user` en ambos, y se niega a correr
contra una base que no sea `localhost`.

**Tablas de auth** (`sessions`, `auth_accounts`, `verifications`): sin RLS, igual
que `users`/`memberships` — Better Auth las consulta antes de conocer la
organización. `AuthAccount` (credenciales) es distinto de `Account` (cuentas
financieras). La organización personal se crea en el hook `user.create.after`
de Better Auth.

**Roles**: `DATABASE_URL` (runtime de la app) usa `app_user`, un rol de Postgres
sin `BYPASSRLS` y que no es dueño de las tablas (los superusuarios y dueños
ignoran RLS incluso con `FORCE ROW LEVEL SECURITY`). `DIRECT_URL` (Prisma
Migrate, seed, scripts de mantenimiento) usa el rol owner (`postgres`), que
bypassa RLS a propósito.

**Patrón obligatorio en `lib/data/repositories/*`**: todo método recibe un
`TransactionClient` (de `withOrgContext`) como primer parámetro y opera sobre
`tx`, nunca sobre el `prisma` global — así toda query corre dentro de la
transacción que fijó `app.current_organization_id`. El `organizationId`
explícito en cada `where` se mantiene igual: RLS es la *segunda* barrera, no un
reemplazo del filtro de aplicación.

**Excepción a propósito — `users`, `organizations`, `memberships` sin RLS**:
`lib/data/auth/get-current-user-context.ts` usa `prisma` directo (sin
`withOrgContext`) porque resolver a qué organización pertenece un usuario es
justamente lo que pasa *antes* de tener un `organizationId` con el cual fijar el
contexto. Ponerle RLS a `memberships` (como tenía originalmente
`prisma/rls-policies.sql`) rompe el login por completo: sin sesión el filtro
evalúa a `NULL` y ninguna fila califica, ni siquiera las del propio usuario.

**Tablas con relación indirecta**: `budget_category_allocations` no tiene
`organizationId` propio (cuelga de `budgetId`) y `budget_versions` cuelga de una
allocation (dos saltos) — sus policies hacen el join explícito en vez del patrón
genérico `"organizationId" = app.current_organization_id()`.

**Gotcha de tipos**: los ids son `TEXT` (ver §D), no `uuid` — la función
`app.current_organization_id()` devuelve `text`, no castear a `uuid` o la
comparación falla en silencio (operador no encontrado).

El test `lib/data/__tests__/rls-isolation.test.ts` (activar con
`RUN_DB_TESTS=true npm run test`) prueba tres casos: filtro explícito, lectura
sin filtro (RLS puro) y escritura cruzada rechazada.

## L. Seguridad

Aislamiento por `organizationId` en cada query (nunca confiar en uno que venga del
cliente) + RLS como segunda barrera; cada id que llega del cliente se verifica
contra la organización (`lib/data/ownership.ts`). Autorización por rol: matriz
pura `lib/core/permissions.ts` y `authorize(permiso)` como primera línea de toda
Server Action (un test estático lo exige). Validación con Zod en cada Server
Action. Prisma parametriza queries; el único SQL crudo usa plantillas
etiquetadas (`set_config` del contexto RLS y el limitador de intentos). Toda
mutación de datos de la organización queda en `AuditLog` en la misma
transacción (test estático de cobertura; página `/auditoria`). Cabeceras: CSP
con nonce por pedido (`proxy.ts`), HSTS, `frame-ancestors 'none'`,
`Permissions-Policy`. Límites de intentos de login/registro como hooks de Better
Auth (también para `auth.api.*`), con IP solo de un proxy de confianza. Secrets
solo en variables de entorno; gitleaks en `evals` (G5).

## M. MVP

**Incluido**: Auth, organización personal automática, CRUD de Categorías/
Subcategorías, Presupuestos con validación de asignación, Cuentas/Gastos/Ingresos/
Transferencias, Dashboard con cálculos reales, gráficos, alertas (calculadas en
cada carga, ver §G), recomendaciones con redistribución asistida y auditada
(ver §H).

**Agregado después del MVP** (fases 10–22, ver §N): edición y borrado de
movimientos y presupuestos, saldos y libro mayor por cuenta, bandeja y
preferencias de notificaciones (in-app y email vía Resend), metas, movimientos
recurrentes, importación de extractos CSV con reglas, escenarios, reportes con
CSV e impresión, modo empresa (organizaciones, invitaciones, roles), auditoría
general y endurecimiento de seguridad.

**Pendiente**: WhatsApp (Fase 23) y billing/SaaS (Fase 24); ambos requieren
servicios externos y quedaron fuera de alcance a propósito.

## N. Roadmap por fases

Fuente de verdad del roadmap. El estado detallado y la evidencia de cada fase
están en `docs/PROGRESS.md`; el registro de cambios, en `docs/CHANGELOG.md`.

| Fase | Alcance | Estado |
|---|---|---|
| 1 | Setup (Next.js, TS, Tailwind, Prisma, Vitest) | ✅ |
| 2 | Base de datos y RLS | ✅ |
| 3 | Autenticación (hoy Better Auth sobre Postgres propio) | ✅ |
| 4 | Categorías y subcategorías | ✅ |
| 5 | Presupuestos con validación de asignación | ✅ |
| 6 | Cuentas, gastos, ingresos y transferencias | ✅ |
| 7 | Dashboard y gráficos | ✅ |
| 8 | Motor de presupuestos | ✅ |
| 9 | Motor de alertas, cron y persistencia | ✅ |
| 10 | Base común: `recordAudit`, formateadores (F0) | ✅ |
| 11 | Editar y borrar movimientos y presupuestos (F1) | ✅ |
| 12 | Saldos, libro mayor y archivado de cuentas (F2) | ✅ |
| 13 | Notificaciones: bandeja y preferencias (F3) | ✅ |
| 14 | Metas financieras (F4) | ✅ |
| 15 | Movimientos recurrentes (F5) | ✅ |
| 16 | Importación CSV y reglas de categoría (F6) | ✅ |
| 17 | Escenarios "qué pasa si" (F7) | ✅ |
| 18 | Reportes, CSV e impresión (F8) | ✅ |
| 19 | Modo empresa: organizaciones, invitaciones, roles (F9) | ✅ |
| 20 | Auditoría general (F10) | ✅ |
| 21 | Seguridad: CSP, límites de intentos, revisiones (F11) | ✅ |
| 22 | Cierre y documentación (F12) | ✅ |
| 23 | WhatsApp (proveedor externo, §I) | ⬜ Fuera de alcance |
| 24 | Billing / SaaS (proveedor externo) | ⬜ Fuera de alcance |

F0–F12 son los nombres del plan de producto de la rama `feat/ui-neumorfismo`
(2026-12-06).

## O. Riesgos

- Proyección lineal simple puede generar desconfianza → documentar la metodología
  en la UI, dejar `ProjectionEngine` abierto a metodologías más avanzadas.
- Operar Postgres y auth propios (backups, parches, rotación de secretos) es
  responsabilidad nuestra → se gestiona como código (Terraform, ver `docs/adr/`).
- `Income`/`Expense` separados complica "todos los movimientos de una cuenta" →
  mitigado con una vista `AccountLedgerView` (UNION), pendiente de crear.
- RLS mal configurado es el riesgo de seguridad más alto en multi-tenant →
  mitigado con tests de aislamiento automatizados
  (`lib/data/__tests__/rls-isolation.test.ts`) que corren en cada
  `npm run verify` contra un Postgres efímero. Pendiente: correrlos también en
  el pipeline de GitLab CI (servicio Postgres).

## P. Decisiones pendientes

- Backups de Postgres en producción (PITR con WAL archiving vs. `pg_dump`
  programado) — depende del destino de despliegue (`docs/adr/`).
- Nombre definitivo del proyecto/dominio.
