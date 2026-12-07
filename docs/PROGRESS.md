# Estado de avance

> Última actualización: 2026-12-06. Este documento existe para retomar el trabajo
> sin perder contexto entre sesiones. Actualízalo cada vez que se cierre una fase.
> Para el detalle cronológico de qué se hizo cada día, ver `docs/CHANGELOG.md`.
>
> **Desde el 2026-12-04 el proyecto ya no usa Supabase** (ni BD ni Auth). Las
> secciones de fechas anteriores que mencionan Supabase, sus variables o el
> proyecto `nosbybetdmmkoyvlqomz` son historial: describen el estado de entonces.

## Cómo retomar el trabajo

1. Lee `docs/ARCHITECTURE.md` si necesitas recordar una decisión de diseño,
   especialmente §K (RLS/roles de Postgres) antes de tocar `prisma/schema.prisma`
   o cualquier repositorio de `lib/data/repositories/`.
2. Revisa la tabla de fases abajo para saber qué sigue. La plataforma (gateway,
   colas, observabilidad, Terraform, GitLab CI) se coordina en `docs/platform/`
   (`PLAN.md`, `HANDOFF.md`) y `docs/adr/`.
3. Levanta el entorno: `npm run db:up && npm run db:setup` (ver README).
4. Corre **`npm run verify`** antes de seguir — si algo falla, arreglarlo es
   prioridad sobre avanzar.

## Plan por fases de producto (rama `feat/ui-neumorfismo`) — 2026-12-06

Plan aprobado por el humano el 2026-12-06: completar el producto **sin servicios
externos nuevos** (WhatsApp y cobros quedan fuera). Cada fase cierra con el bucle
completo en verde (lint, tipos, unit, tests de BD, evals G1–G4, build, E2E) y un
commit `feat(fN)`.

| Fase | Estado | Evidencia |
|---|---|---|
| UI · Rediseño neumórfico | ✅ Hecho | Commit `07778a7`; E2E 12/12. |
| F0 · Base común | ✅ Hecho | `lib/data/audit.ts` (`recordAudit`), formateadores únicos en `lib/format.ts` con test. |
| F1 · Editar y borrar | ✅ Hecho | Repositorios de gastos, ingresos, transferencias y presupuestos con `update`/`delete` auditados y verificación de propiedad (`lib/data/ownership.ts`); tests de BD `movements-repository.test.ts` (7) y `budget-repository.test.ts` (6), incluido el aislamiento entre organizaciones. UI: `components/ui/editable-item.tsx` (edición en línea y borrado en dos pasos). E2E nuevo `e2e/tests/movements-edit.spec.ts` (2 tests); suite 14/14. |
| F2 · Saldos por cuenta y archivado | ✅ Hecho | Migración `2_account_opening_balance` (`Account.openingBalance`). Motor puro `lib/core/account-balance.ts` (10 tests: saldo, deuda/cupo de tarjeta, libro mayor con saldo corrido). `accountRepository`: saldos con 4 consultas agregadas, libro mayor, crear/editar/archivar/restaurar auditados; 6 tests de BD (incluye aislamiento). Rutas: `/cuentas` con saldos y "Archivadas", `/cuentas/[id]` (libro mayor paginado), tarjeta "Saldo en cuentas" en el dashboard. E2E `accounts-balance.spec.ts` (2) y `theme.spec.ts` (1); suite 17/17. |
| F3 · Notificaciones | ✅ Hecho | `notificationRepository` (bandeja filtrada por `userId` además de RLS, leer/leer todas/archivar, preferencias con upsert) y motor puro `preference-matrix.ts` (in-app activado por defecto, externos opt-in). `syncBudgetAlerts` respeta la preferencia in-app. `LogEmailProvider` sin `RESEND_API_KEY` fuera de producción. Rutas: campana en la barra superior, `/notificaciones`, `/ajustes/notificaciones`. 4 tests de BD, 11 unitarios; E2E `notifications.spec.ts` (2), suite 19/19. La spec siembra notificaciones por SQL porque el arnés no expone `CRON_SECRET`. |
| F4 · Metas financieras | ✅ Hecho | Migración `3_goal_contributions` (RLS por organización). Motor `lib/core/goals/goal-progress.ts` (12 tests: cumplida, sin fecha, atrasada, vencida, el mismo día, recién creada, monto inicial fuera del ritmo). `goalRepository` auditado (`GOAL_*`), retiros sin saldo negativo; 5 tests de BD. Rutas `/metas`, `/metas/[id]`, widget en el dashboard, entrada "Metas" en la navegación. E2E `goals.spec.ts`; suite 20/20. |
| F5 · Movimientos recurrentes | ✅ Hecho | Migración `4_recurring_occurrences`. Motor `lib/core/recurring/schedule.ts` (7 tests: semanal, fin de mes, bisiesto, trimestral, anual, atrasos limitados). `recurringRepository` (crear con plantilla validada por Zod, pausar/reanudar/borrar auditados, `runDue` idempotente, confirmar con monto ajustable, omitir); 6 tests de BD. Cron `/api/cron/recurring` (diario, `vercel.json`) y helper `isAuthorizedCronRequest`. Ruta `/recurrentes`; crear una regla genera en el acto lo ya vencido. E2E `recurring.spec.ts`; suite 21/21. |
| F6 · Importación CSV | ✅ Hecho | Sin migración. Núcleo `lib/core/import/` (csv, values, preview, limits; 27 tests). `importRepository` (vista previa y commit todo-o-nada, revalidado en servidor) y `categoryRuleRepository` auditados; 5 tests de BD. Ruta `/importar` (asistente + reglas). E2E `import.spec.ts`; suite 22/22. |
| F7 · Escenarios | ✅ Hecho | Sin migración. Motor puro `lib/core/scenarios/` (4 tests; ajuste 0 = `budget-engine`). `scenarioRepository` auditado (3 tests de BD). Rutas `/escenarios` (constructor en vivo) y `/escenarios/[id]` (guardado vs. hoy). E2E `scenarios.spec.ts`; suite 23/23. |
| F8 · Reportes | ✅ Hecho | Sin migración. Núcleo `lib/core/reports/` (agregador + CSV seguro; 7 tests), filtros compartidos (3 tests), `reportRepository` (3 tests de BD). Rutas `/reportes` y `/reportes/export` (CSV), vista imprimible. E2E `reports.spec.ts`; suite 24/24. |
| F9 · Modo empresa | ✅ Hecho | Migración `5_invitations` (RLS). Matriz `lib/core/permissions.ts` (44 tests); `authorize()` en todas las Server Actions con test estático acción↔permiso; organización activa por cookie validada; invitaciones con hash (6 tests de BD); `/organizacion`, `/invitacion/[token]`, selector y UI de solo lectura. E2E `organizations.spec.ts`; suite 25/25. |
| F10 · Auditoría | ✅ Hecho | Categorías auditadas; test estático de cobertura (todo método que escribe audita o está exento con razón); migración `6_audit_log_index`; `/auditoria` con filtros, paginación y diff antes/después (permiso `audit:read`). E2E `audit.spec.ts` + Visor sin acceso en `organizations.spec.ts`. |
| F11 · Seguridad | ✅ Hecho | Límites de login/registro como hooks de Better Auth (HTTP y Server Actions; solo fallos por cuenta; IP solo de proxy de confianza); migración `7_rate_limits`; CSP con nonce + Permissions-Policy/COOP; revisión de seguridad sin hallazgos ≥ 8; revisión de código con 7 hallazgos corregidos; gitleaks limpio. E2E `security.spec.ts`. |
| F12 · Cierre | ✅ Hecho | Roadmap real en `docs/ARCHITECTURE.md` §N (sin referencia circular); §G/§I/§J/§L/§M al día; crons diarios en la documentación; entradas de `FUTURE_MAP.md` pedidas a A8 por HANDOFF (H30–H33); regresión completa en verde. |
| F13 · Proyección multi-mes | ✅ Hecho | Motor puro `forecast.ts` (recurrentes por fecha + promedio variable 90 días + ajustes del escenario; horizontes 3/6/9/12; saldo mínimo, mes negativo, metas); `forecastRepository`; panel con gráfico y tabla en `/escenarios` y `/escenarios/[id]`. Selector de tema Claro/Oscuro/Sistema. E2E `forecast.spec.ts`, `theme.spec.ts`. |
| F14 · Idiomas | ✅ Hecho | Interfaz completa en español, inglés, francés y portugués (`lib/i18n`); selector en la barra superior y en el ingreso; cookie + `users.locale`; formatos por idioma; errores, alertas, recomendaciones y notificaciones con código y parámetros. Migración `8_i18n`. Tests de paridad del diccionario y E2E `language.spec.ts`. |

Reglas de F1 que conviene recordar:
- Un presupuesto con redistribuciones aplicadas no se puede borrar (es historial auditado).
- Al editar, una categoría que se deja en $0 se quita; si ya tiene gastos en el período
  o redistribuciones, se conserva en $0. Cada cambio de monto queda en `BudgetVersion`.
- Una cuenta se archiva solo con saldo $0.00, y mientras esté archivada sus
  movimientos no se crean, editan ni eliminan (así el saldo sigue en 0).
- En tarjetas de crédito el saldo negativo es deuda: el formulario pide "Deuda
  inicial" en positivo y la guarda como saldo negativo.
- Los datos que viajan a Client Components deben ser planos (sin `Decimal`):
  usar `accountRepository.listOptions` para selectores.
- Dentro de `withOrgContext` no usar `Promise.all`: la transacción tiene una sola
  conexión y pg@9 lo prohibirá. Los `include` de Prisma 7.9 también consultaban en
  paralelo; se resolvió con `previewFeatures = ["relationJoins"]` (una sola consulta
  con JOIN). El bucle E2E ahora falla ante cualquier `DeprecationWarning`.
- Las Server Actions muestran solo mensajes de dominio (`lib/data/errors.ts`); cualquier
  otro error se registra en el servidor y se responde con un mensaje genérico
  (`lib/data/action-result.ts`).

## Fase B (E2E + future map) — 2026-12-04

**Dueño: agente A8 de la sesión de plataforma** (decisión humana, ver
`docs/platform/HANDOFF.md` H10), sobre su diseño de `e2e/` (paquete npm propio,
Postgres efímero en el puerto 54332). Esta sesión no escribe en `e2e/`.

Aporte de esta sesión:
- **Escenario determinista** `npm run db:seed:alertas` (`prisma/seed.ts`):
  presupuesto del mes en curso con Alimentación 90/100 (RISK) y Transporte
  20/200 (NORMAL). Re-ejecutable: restablece montos, fechas, alertas y
  redistribuciones.
- **QA en navegador real (Playwright, manual guiado por agente)** — cierra
  pendientes de agosto: el dashboard muestra las 3 alertas (umbral, proyección,
  ritmo) y la recomendación "hasta $5.00 desde Transporte hacia Alimentación";
  "Aplicar redistribución" pide confirmación; **Cancelar no mueve nada**
  (verificado en BD); **Confirmar** mueve $5 (105/195), crea
  `BudgetReallocation` y `AuditLog` `BUDGET_REALLOCATION_APPLIED`, y el
  dashboard se actualiza.

**Hallazgo corregido el mismo día** (decisión humana: sin deuda técnica):
- El monto sugerido por `detectReallocationOpportunities` era
  `gastado − 85% × asignado`, que ignora que mover dinero también sube lo
  asignado: tras aplicar $5, Alimentación quedaba en 86% (aún RISK) y aparecía
  otra sugerencia de $0.75. Ahora es el mínimo que de verdad saca de riesgo
  (`gastado / (asignado + X) < 85%` → $5.89), con tope en lo que la donante
  puede ceder sin entrar ella en riesgo (antes podía vaciarla hasta 100%).
- TDD: tests con los valores correctos ($29.42, $5.89, tope de donante $29.41,
  umbral personalizado $12.51) — verificados en rojo contra el código viejo
  (5 fallan) y en verde con el nuevo. El test viejo fijaba el valor erróneo ($25).
- UI: la key del botón ahora deriva de la sugerencia, así que una sugerencia
  nueva no hereda "Redistribución aplicada." de la anterior.
- **Porcentajes mostrados truncados, no redondeados** (`lib/core/percent.ts`,
  `displayPercent`): con 84.99% (ATTENTION) la UI decía "85%", el umbral de
  riesgo. Ahora lo mostrado nunca cruza un umbral que el estado real no cruzó.
  Aplicado en los 12 puntos que mostraban porcentajes (mensajes de alertas y
  recomendaciones, tarjetas del dashboard). Los estados se siguen calculando con
  el valor exacto.
- **Docker**: `docker-compose.yml` y `docker-compose.test.yml` compartían nombre
  de proyecto (el de la carpeta); un `--remove-orphans` desde tests habría
  borrado la base de desarrollo. Ahora cada uno tiene `name:` propio.
- Resultado: `npm run verify` exit 0 — 90/90 tests. Verificado en la app real:
  sugerencia de $5.89, al aplicarla Alimentación sale de riesgo, sin sugerencia
  encadenada, porcentajes en 84%, consola y log del servidor sin errores.

## Salida de Supabase: Postgres propio + Better Auth — 2026-12-04

Decisión del humano: sin deuda técnica y sin dependencia externa de identidad.
La capa de datos ya era Postgres estándar (Prisma + `@prisma/adapter-pg`, cero
llamadas a `supabase.from()`); Supabase solo se usaba para Auth, en 6 puntos.

- **Base de datos**: Postgres 17 en Docker — `docker-compose.yml` (desarrollo,
  puerto 54320, volumen persistente) y `docker-compose.test.yml` (tests, 54329,
  en memoria). `scripts/db/bootstrap.ts` reemplaza a `scripts/test-db/reset.ts`:
  `prisma migrate deploy` (con historial, como en producción) + RLS + rol
  `app_user` (usuario y contraseña tomados de `DATABASE_URL`, sin valores fijos
  en código). Se niega a correr contra una base que no sea `localhost`.
- **Auth**: Better Auth 1.7.29 (`lib/data/auth/auth.ts`). Migración
  `1_better_auth`: `users` + `emailVerified`/`image` (`name` obligatorio),
  tablas `sessions`, `auth_accounts` (credenciales; ≠ `Account` financiero) y
  `verifications`. Confirmación de email obligatoria (Resend; sin
  `RESEND_API_KEY` el enlace va a la consola en desarrollo y el registro falla
  en producción). La organización personal la crea el hook `user.create.after`;
  `signIn` la re-asegura como red de seguridad. `proxy.ts` valida la sesión
  firmada (no solo que exista la cookie). Eliminados `@supabase/*`,
  `lib/data/supabase/`, `app/auth/callback/` y las variables `*SUPABASE*`.
- **Deuda saldada**: `postinstall` ya funciona en un clon limpio
  (`prisma.config.ts` no exige `DIRECT_URL` para `prisma generate`); dotenv ya no
  ensucia el SQL de `db:migrate`; `rls-policies.sql` es idempotente; `app_user`
  hereda permisos de tablas futuras (`alter default privileges`); el seed crea
  un usuario demo con contraseña (antes no podía entrar nadie) y se niega a
  correr fuera de `localhost`; los tests de integración ya no ensucian ninguna
  base compartida (la de tests se recrea en cada `verify`).
- **Verificación**: `npm run verify` exit 0 (83/83 tests, build limpio). Flujo
  de auth contra el servidor real: 13/13 casos por HTTP (sin sesión → login,
  cookie falsificada → login, clave mala → 401, registro, login sin confirmar
  → 403, enlace de confirmación → sesión, logout) **y** en navegador con
  Playwright por los formularios reales (Server Actions): registro, aviso de
  email sin confirmar, enlace → dashboard, logout, login demo. Consola del
  navegador sin errores.

**Ya no aplica** (era específico de Supabase): purgar las ~70 organizaciones de
prueba, las variables de Vercel `*SUPABASE*`, el pooler de Supabase (6543),
la decisión de backups "plan Pro de Supabase vs. `pg_dump`".

**Pendiente** (no es deuda de este cambio, es trabajo siguiente):
- Destino de producción: hoy el deploy de Vercel apuntaba a Supabase y **dejará
  de funcionar** con este código hasta que exista un Postgres de producción
  (lo define ADR-0001 de `docs/adr/`). No se hizo push.
- Dar de baja el proyecto de Supabase (acción del humano en su consola).
- `verify` en GitLab CI con un servicio Postgres (agente A6 / H5).
- Pruebas E2E automatizadas con Playwright (Fase B) — hoy la prueba en
  navegador fue manual, guiada por un agente.

## Fase A (metodología agéntica): bucle de verificación local — 2026-12-04

Primer paso del cambio a desarrollo agéntico (bucles de retroalimentación →
future map + E2E → evals/guardrails). Hecho:

- **Postgres efímero en Docker** (`docker-compose.test.yml`, `postgres:17-alpine`,
  puerto 54329, datos en `tmpfs`) con migraciones + `prisma/rls-policies.sql` +
  rol `app_user` sin `BYPASSRLS`. (El script original, `scripts/test-db/reset.ts`,
  se reemplazó ese mismo día por `scripts/db/bootstrap.ts`, ver arriba.)
- **Los tests de integración solo corren contra localhost**: con
  `RUN_DB_TESTS=true`, `vitest.config.mts` carga `.env.test` (con `override`) y
  aborta si `DATABASE_URL`/`DIRECT_URL` no apuntan a localhost.
- **Scripts**: `db:test:up`, `db:test:reset`, `db:test:down`, `test:db`,
  `typecheck` (`next typegen && tsc --noEmit`) y **`verify`** = lint →
  typecheck → BD efímera → tests (incluye integración y RLS) → build.
  `npm run verify` es el bucle que todo agente debe pasar antes de declarar
  algo terminado.
- **Primer hallazgo del bucle**: la aserción de `notifications` en
  `alerts-repository.test.ts` (agregada el 2026-08-25, nunca corrida contra BD)
  fallaba según el día del mes — al inicio del período, gastar el 100% dispara
  también PROJECTION/VELOCITY. Era el test, no el código: ahora usa
  `arrayContaining`.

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

## Bloqueadores al 2026-08-25 (historial: eran de Supabase/Vercel, ver "Salida de Supabase" arriba)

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
| 10–22 | ✅ Hecho | Plan de producto F0–F12 (2026-12-06): ver "Plan por fases de producto" arriba y la tabla de `docs/ARCHITECTURE.md` §N. |
| 23–24 | ⬜ Fuera de alcance | WhatsApp y billing/SaaS: requieren servicios externos (decisión del 2026-12-06). |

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
