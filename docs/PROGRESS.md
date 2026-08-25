# Estado de avance

> Última actualización: 2026-08-24. Este documento existe para retomar el trabajo
> sin perder contexto entre sesiones. Actualízalo cada vez que se cierre una fase.
> Para el detalle cronológico de qué se hizo cada día, ver `docs/CHANGELOG.md`.

## Cómo retomar el trabajo

1. Lee `docs/ARCHITECTURE.md` si necesitas recordar una decisión de diseño,
   especialmente §K (RLS/roles de Postgres) antes de tocar `prisma/schema.prisma`
   o cualquier repositorio de `lib/data/repositories/`.
2. Revisa la tabla de fases abajo para saber qué sigue.
3. Corre `npm run test && npm run lint && npm run build` antes de seguir — si algo
   falla, arreglarlo es prioridad sobre avanzar una fase nueva.
4. La conectividad a Supabase quedó confirmada el 2026-08-21 (`RUN_DB_TESTS=true
   npm run test` en verde). Lo que sigue pendiente son las pruebas de navegador
   (bloqueadas la última vez porque la extensión de Chrome no estaba conectada) y
   el deploy en Vercel (bloqueado por variables de entorno) — ver "Qué falta
   probar" y "Bloqueadores activos" abajo.
5. **Antes de correr más tests de integración**: `lib/data/__tests__/*.test.ts`
   (salvo `alerts-repository.test.ts`) crean usuarios/organizaciones reales
   contra Supabase y **no los borran** — el proyecto ya acumuló ~70
   organizaciones de pruebas. No es bloqueante, pero conviene decidir con el
   usuario si se limpia antes de que crezca más (ver "Bloqueadores activos").

## Motores de alertas y recomendaciones — ahora conectados a UI

> Continuación de la sesión de producción de hoy. El motor de alertas
> (`lib/core/alerts/`) y el de recomendaciones (`lib/core/recommendations/`)
> existían desde la Fase 1 como lógica pura testeada, pero **huérfanos**: nada
> en `app/` ni `components/` los invocaba. Esto es lo que se cerró:

- **`lib/data/repositories/insights-repository.ts`** (nuevo): `computeBudgetAlerts()`
  y `computeBudgetRecommendations()` — funciones puras que toman el
  `DashboardSummary` ya calculado y lo pasan por ambos motores. Único punto de
  wiring; ni `app/page.tsx` ni los componentes vuelven a tocar `lib/core`
  directamente.
- **`components/dashboard/alerts-panel.tsx`** (nuevo): lista las alertas
  activas (THRESHOLD/PROJECTION/VELOCITY/IDLE) por severidad; estado positivo
  explícito ("Todo en orden") cuando no hay ninguna.
- **`components/dashboard/recommendations-panel.tsx`** + **`apply-reallocation-button.tsx`**
  (nuevos): panel de recomendaciones con `whatDetected/why/suggestion`. Cuando
  el tipo es `REALLOCATION_OPPORTUNITY`, aparece un botón "Aplicar
  redistribución" con confirmación de dos pasos (nunca se mueve dinero sin que
  el usuario confirme explícitamente — guardrail del spec original, sección
  25-26, 110).
- **`lib/data/repositories/reallocation-repository.ts`** + **`lib/data/recommendations/actions.ts`**
  (nuevos): la Server Action `applyReallocationAction` mueve el monto entre
  las dos `Budget2CategoryAllocation`, crea un `BudgetReallocation` **y** un
  `AuditLog` (`action: "BUDGET_REALLOCATION_APPLIED"`, con snapshot
  before/after) en la misma transacción. Valida que ambas asignaciones
  pertenezcan a la misma organización y al mismo presupuesto, y que el monto
  no supere lo asignado al donante.
- **`lib/data/repositories/dashboard-repository.ts`**: `DashboardSummary` ahora
  incluye `allocationId` por categoría y `elapsedDays/totalDays/remainingDays`
  del presupuesto activo — datos que los dos motores necesitan y que antes se
  recalculaban (mal) dentro de `app/page.tsx`.
- **Fix de tooling**: `vitest.config.mts` no cargaba `.env.local` (a
  diferencia de Next.js) — `RUN_DB_TESTS=true npm run test`, tal como está
  documentado en el README, en realidad nunca llegaba a conectar con
  Supabase. Corregido; no afecta CI (el archivo no existe ahí).
- **Tests**: 72 en verde (antes 58+4 = 62) — incluye
  `insights-repository.test.ts` (puro, sin DB) y
  `reallocation-repository.test.ts` (integración real contra Supabase: mueve
  montos, crea auditoría, rechaza cruces de presupuesto y montos excedidos).
  `npm run lint` y `npm run build` (con chequeo de TypeScript) limpios.

**Pendiente de esta pieza:**
- Prueba manual en navegador — el flujo de "Aplicar redistribución" solo se
  verificó con build + tests, nunca clickeado en un navegador real.
- Persistir alertas en `BudgetAlert` + wiring a un cron (sigue siendo Fase 9,
  ver abajo) — hoy las alertas se recalculan en cada carga del dashboard, no
  se guardan ni se re-notifican.

**Cerrado el 2026-08-21**: `reallocation-repository.apply` ahora valida el
monto contra el *disponible real* de la donante (asignado − gastado en el
período del presupuesto vigente, vía `tx.expense.aggregate`), no solo contra
lo asignado — ver `docs/CHANGELOG.md`.

## Bloqueadores activos

- **Vercel todavía no tiene las variables de entorno actualizadas.** Local ya
  corre contra Supabase real (proyecto `nosbybetdmmkoyvlqomz`) con migraciones
  aplicadas y RLS activo, pero Vercel sigue con la config vieja (o vacía). Falta:
  1. En Vercel → Project Settings → Environment Variables (Build **y** Runtime):
     `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
     `SUPABASE_SERVICE_ROLE_KEY` (las nuevas API keys `sb_publishable_.../
     sb_secret_...`, no las legacy anon/service_role JWT).
  2. `DATABASE_URL` = conexión pooled con el rol `app_user` (puerto 6543,
     `?pgbouncer=true`, usuario `app_user.nosbybetdmmkoyvlqomz`) — **no** el rol
     `postgres`. `DIRECT_URL` = conexión del rol owner (puerto 5432,
     `postgres.nosbybetdmmkoyvlqomz`) — la usan solo migraciones/seed, nunca el
     runtime de la app.
  3. `CRON_SECRET` (nuevo, 2026-08-21) — cualquier valor secreto random;
     Vercel lo manda automáticamente como header `Authorization: Bearer` en
     cada invocación del cron de `vercel.json`. Sin esta variable,
     `app/api/cron/alerts/route.ts` rechaza todo con 401 (fail closed a
     propósito, ver el comentario en el archivo).
  4. Redeploy y repetir el camino feliz (registro → login → dashboard) contra la
     URL de producción — todavía no se ha probado ahí.
- **Backups**: sin decidir todavía (plan Pro de Supabase vs. `pg_dump`
  programado). Ver `docs/ARCHITECTURE.md` §P.
- **Datos de prueba acumulados en Supabase real**: `lib/data/__tests__/*.test.ts`
  (excepto `alerts-repository.test.ts`, que sí limpia) crean usuarios/
  organizaciones reales contra el proyecto `nosbybetdmmkoyvlqomz` y nunca los
  borran — a la fecha (2026-08-21) hay ~72 organizaciones de prueba
  acumuladas (confirmado corriendo `/api/cron/alerts` localmente, que las
  cuenta). No rompe nada hoy, pero: (a) va a seguir creciendo cada vez que
  alguien corra `RUN_DB_TESTS=true npm run test`, y (b) cuando el cron de
  alertas corra en producción, va a iterar sobre esas ~72 organizaciones de
  prueba innecesariamente. Pendiente decidir con el usuario: agregar cleanup
  (`afterEach`) al resto de los tests de integración (mismo patrón que
  `alerts-repository.test.ts`, cuidando el orden por las FK `Restrict` hacia
  `categories` y que los deletes corran dentro de `withOrgContext` por RLS) y/o
  purgar las organizaciones ya acumuladas.

## Estado por fase (roadmap de 24 fases, ver `docs/ARCHITECTURE.md` §N)

| Fase | Estado | Notas |
|---|---|---|
| 1. Setup del proyecto | ✅ Hecho | Next.js 16 + TS + Tailwind + shadcn + Prisma + Vitest. |
| 2. Base de datos | ✅ Hecho y probado | Migración inicial aplicada (24 tablas). `prisma/rls-policies.sql` corregido (ver "Bugs encontrados" abajo) y activo con rol `app_user` sin `BYPASSRLS`. |
| 3. Autenticación | ✅ Hecho y probado en navegador | Registro con confirmación de email (`app/auth/callback/route.ts`), login, logout. Organización personal se crea vía `ensureUserProvisioned` (no en el camino de lectura, ver bug #5 abajo). |
| 4. Categorías | ✅ Hecho y probado | CRUD + subcategorías + desactivación con confirmación probados en navegador real. |
| 5. Presupuestos | ✅ Hecho y probado | Validación de asignación excedida probada en navegador (mensaje exacto del monto de exceso). |
| 6. Ingresos y gastos | ✅ Hecho y probado | Incluye Cuentas y Transferencias — transferencia confirmada que NO cuenta como gasto en el dashboard. |
| 7. Dashboard | ✅ Hecho y probado | Cálculos y gráficos (light/dark) verificados contra datos reales. El fix del N+1 (`dashboard-repository.ts`) tiene su test (`dashboard-repository.test.ts`) reconfirmado con `RUN_DB_TESTS=true npm run test` el 2026-08-21 (75/75 en verde). |
| 8. Motor de presupuestos | ✅ Hecho y testeado | Sin cambios esta sesión. |
| 9. Motor de alertas → cron + persistencia | 🟡 Persistencia, cron y envío real por Email conectados; solo falta probar en vivo | `lib/data/repositories/alerts-repository.ts` (`syncBudgetAlerts`, nuevo 2026-08-21, TDD) persiste `BudgetAlert` con anti-spam vía `dedupeKey` y auto-resuelve alertas que dejan de dispararse. `app/api/cron/alerts/route.ts` + `vercel.json` (cron cada 6h) lo invoca para todas las organizaciones, protegido por `CRON_SECRET`. **2026-08-25**: `lib/data/notifications/resend-email-provider.ts` (`NotificationProvider` real sobre el SDK de Resend, revisa `response.error` explícitamente porque Resend puede resolver con éxito HTTP y aun así fallar el envío) + `lib/data/notifications/prisma-notification-preference-resolver.ts` (implementación real de `NotificationPreferenceResolver`; sin fila de preferencia explícita, el canal queda **deshabilitado** — opt-in, nunca se manda un email real a alguien que no lo pidió) + `create-notification-service.ts` (factory: sin `RESEND_API_KEY` arma el servicio sin providers, no rompe). **Conectado al cron el mismo día**: `syncBudgetAlerts` ahora devuelve `notifications` (un `AlertNotificationTarget` por alerta×miembro, misma forma que `NotificationPayload`) en vez de enviar desde dentro de la transacción de Prisma — `route.ts` llama a `notificationService.send()` por cada uno **después** de que `withOrgContext` cierra, para no mantener la transacción abierta esperando una llamada de red a Resend. 9 tests (73/73 en verde, incluida una aserción nueva sobre `notifications` en el test de integración — no se pudo re-ejecutar contra Supabase real por falta de credenciales en esta sesión, revisar en la próxima), `tsc`/lint/build limpios. **Falta**: probar el flujo end-to-end en un navegador/con Resend real, y providers de WhatsApp (siguen sin empezar). **Bug de producción real encontrado y corregido el mismo día**: el `vercel.json` con cron cada 6h (`0 */6 * * *`) llevaba **7 días bloqueando todo deploy a producción** — el plan Hobby de Vercel solo permite cron jobs una vez al día, y `vercel --prod` rechazaba el deploy con `deploy_failed` antes de intentar siquiera construir. Cambiado a `0 12 * * *` (una vez al día, ~7am Ecuador). Esto explica por qué ningún cambio de las últimas sesiones había llegado a producción, no solo un problema de conexión de Git (que también se reparó: el link con GitHub existía pero estaba en estado `sourceless`, sin webhook activo — desconectado y reconectado). |
| 10-24 | ⬜ Fuera de alcance de esta sesión | Ver roadmap completo en `docs/ARCHITECTURE.md` §N. No se tocó nada de esto. |

## Trabajo de esta sesión: llevar a producción (fuera del roadmap de 24 fases)

Sesión enfocada en desbloquear y endurecer las Fases 1-8 (no en agregar fases
nuevas). Resumen — detalle día a día en `docs/CHANGELOG.md`:

- Migraciones aplicadas contra Supabase real, `prisma.config.ts` corregido para
  Prisma 7 (usa `DIRECT_URL`, sin shadow database).
- Los 7 repositorios de `lib/data/repositories/` refactorizados para recibir un
  `TransactionClient` de `withOrgContext` — patrón ahora obligatorio, ver
  `docs/ARCHITECTURE.md` §K.
- RLS activo con un rol `app_user` sin `BYPASSRLS`, verificado con 3 tests de
  aislamiento (`RUN_DB_TESTS=true npm run test`) y probado en navegador real.
- `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, `app/loading.tsx`
  + cabeceras de seguridad en `next.config.ts`.
- N+1 del dashboard resuelto (`dashboard-repository.ts` pasó de N queries a 1
  `groupBy` por presupuesto).
- Dark mode con `next-themes` (los estilos `.dark` existían pero nada los
  activaba).
- CI en `.github/workflows/ci.yml` (lint + test + build en cada push/PR).

### Bugs reales encontrados y arreglados (ninguno estaba en el plan original)

1. **Race condition en el login**: `layout.tsx` y cada página llamaban
   `getCurrentUserContext()` por separado; cada una hacía su propio
   `user.upsert`, y dos requests concurrentes chocaban contra el unique
   constraint de `id`. Se separó la escritura (`ensureUserProvisioned`, llamada
   una sola vez desde signIn/signUp/callback) de la lectura (`cache()`).
2. **Fechas con un día de desfase**: `Intl.DateTimeFormat` sin `timeZone: "UTC"`
   en presupuestos/gastos/ingresos/transferencias mostraba el día anterior al
   ingresado cuando el proceso corre en timezone negativo (América). Corregido
   en los 4 `formatDate`.
3. **`prisma/rls-policies.sql` nunca se había probado contra Postgres real** —
   tenía 5 bugs: columnas snake_case (`organization_id`) cuando las reales son
   camelCase citadas (`"organizationId"`); la función de contexto devolvía
   `uuid` cuando las columnas son `TEXT`; `budget_category_allocations` sin
   `organizationId` propio (necesita join vía `budgetId`);
   `budget_versions` faltaba por completo de la lista; y la policy de
   `memberships` rompía el login (ver detalle en `docs/ARCHITECTURE.md` §K).

## Qué falta probar

Probado en local, contra Supabase real, en navegador (antes del fix del N+1 y de
agregar dark mode — ver siguiente bloque para lo que quedó sin re-verificar):

- [x] Registro → login → logout (incluye que se cree la `Organization` personal).
- [x] Crear categoría, subcategoría, desactivar una con gastos asociados.
- [x] Crear presupuesto con asignación que excede el total.
- [x] Registrar un gasto y un ingreso, verificar que aparecen en el dashboard.
- [x] Registrar una transferencia y confirmar que NO se cuenta como gasto.
- [x] Dashboard: semáforo de categoría y gráficos en light y dark mode (con el
      dashboard-repository viejo, basado en N queries — ver abajo).
- [x] Test de aislamiento RLS (`RUN_DB_TESTS=true npm run test`) con dos
      organizaciones distintas — 3 casos (filtro explícito, lectura sin filtro,
      escritura cruzada).

**Resuelto el 2026-08-21**: el corte hacia el puerto de Postgres de Supabase
era transitorio — `Test-NetConnection` confirmó TCP abierto en 5432 y 6543, y
`RUN_DB_TESTS=true npm run test` corrió limpio en el segundo intento (el
primer intento dio timeout de 5000ms en dos tests, arranque en frío de la
conexión/engine de Prisma, no un problema real). Sigue pendiente lo que
requiere navegador o Vercel:

- [x] `RUN_DB_TESTS=true npm run test` con el código final — 73/73 en verde
      (72 + el test nuevo de disponible real de `reallocation-repository`),
      incluye `dashboard-repository.test.ts` y los 3 de RLS.
- [x] **Endurecer `reallocation-repository.apply`** — ahora valida contra el
      disponible real (asignado − gastado) de la categoría donante, no solo
      contra lo asignado. TDD: test nuevo en rojo confirmado, luego
      implementación, 73/73 en verde.
- [ ] Toggle de dark mode (`next-themes`) clickeado en el navegador — el código
      compila y lintea limpio, pero no se probó interactivamente. Bloqueado de
      nuevo el 2026-08-24: las herramientas `mcp__claude-in-chrome__*` sí
      cargaron (ya no estaban diferidas), pero `tabs_context_mcp` respondió
      "Browser extension is not connected" en 3 intentos y
      `list_connected_browsers` devolvió `[]` — no hay ninguna instancia de la
      extensión de Chrome conectada a esta cuenta todavía. Servidor de
      desarrollo sí se dejó corriendo en `http://localhost:3000` (confirmado
      con `curl`, HTTP 307) para retomar en cuanto se conecte la extensión.
- [ ] **Camino feliz completo contra el deploy de Vercel** — solo se probó en
      local. Bloqueado además por las variables de entorno de Vercel (ver
      "Bloqueadores activos").
- [ ] **Paneles de alertas y recomendaciones, clickeados en un navegador
      real** — incluye confirmar/cancelar "Aplicar redistribución" y ver que
      el monto se refleje en el dashboard tras la redistribución. Código
      compila, lintea y los 73 tests pasan (8 de ellos contra Supabase real),
      pero nadie lo vio renderizado todavía. Bloqueado de nuevo el 2026-08-24
      por la misma razón que el punto anterior (extensión de Chrome no
      conectada). Plan ya preparado para cuando se desbloquee: crear
      categorías "Comida" (asignar $100, gastar $90 → 90% usado → RISK) y
      "Transporte" (asignar $200, gastar $20 → NORMAL, $180 disponibles) en el
      mismo presupuesto — con `DEFAULT_THRESHOLDS` (`risk: 85`) y la lógica de
      `detectReallocationOpportunities` en
      `lib/core/recommendations/recommendation-engine.ts`, esto dispara una
      alerta THRESHOLD (RISK) sobre "Comida" y una recomendación
      `REALLOCATION_OPPORTUNITY` sugiriendo mover $5 de "Transporte" a
      "Comida" (shortfall = gastado − 85% del presupuesto de la categoría en
      riesgo, limitado por lo disponible del donante).
- [ ] **Cron de Vercel para el motor de alertas** (Fase 9) — sigue sin
      `vercel.json` ni Route Handler; las alertas solo se calculan al cargar
      el dashboard, no se persisten ni se re-notifican solas.
