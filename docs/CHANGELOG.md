# Changelog

> Registro cronológico de lo que se hizo sesión a sesión. A diferencia de
> `docs/PROGRESS.md` (estado actual, se sobrescribe), este archivo es un
> historial — nunca se borra, solo se agregan entradas nuevas arriba.

## 2026-12-06

### F14 · Interfaz en cuatro idiomas (rama `feat/ui-neumorfismo`)
- `lib/i18n`: idiomas es/en/fr/pt; cookie `locale` (httpOnly) con respaldo en
  `Accept-Language`; las URLs no cambian. `getI18n()` en el servidor,
  `useI18n()` en el cliente (el navegador solo recibe el diccionario activo).
  Formatos por idioma (`f.money`, `f.date`, `f.relative`…), moneda siempre USD.
- Textos por sección en `lib/i18n/messages/*` con `defineMessages` (el español
  define el tipo; los otros idiomas no compilan si falta una clave).
- Errores de dominio con clave + parámetros (`DomainError.translate`); Zod con
  claves; los motores de alertas, recomendaciones e importación emiten
  `code`/`params` y conservan el texto en español (`message`, `error`).
- Migración `8_i18n`: `users.locale` (se guarda al elegir) y
  `notifications.messageData` (la bandeja se arma en el idioma de quien lee; las
  antiguas muestran el texto guardado). Correos de alertas en el idioma de cada
  miembro; verificación e invitación en el de quien la dispara.
- Selector con `useId` (había dos `id="locale"` en el shell).
- Evidencia: `lib/i18n/__tests__/dictionary.test.ts` (paridad de claves y
  marcadores en los 4 idiomas; español = texto de los motores), E2E
  `language.spec.ts`; specs existentes sin cambios (español idéntico).

### F13 · Proyección multi-mes y selector de tema (rama `feat/ui-neumorfismo`)
- Motor puro `lib/core/scenarios/forecast.ts`: ventanas de un mes desde hoy,
  ocurrencias de reglas activas desde `nextRunDate` (con `nextOccurrenceAfter`),
  pendientes en el mes 1, promedio variable de movimientos sin `recurringRuleId`
  (90 días, o desde el primer movimiento; sin extrapolar menos de 30 días),
  ajustes del escenario (ingreso y % repetidos, gasto extra puntual), saldo
  mínimo, primer mes negativo e impacto en metas. Horizontes 3/6/9/12.
- `forecastRepository.base` (solo lectura, acotado a la organización) y
  `ForecastPanel` en `/escenarios` (en vivo con los ajustes; también sin permiso
  de escritura o sin presupuesto) y en `/escenarios/[id]` (ajustes guardados).
- Selector Claro/Oscuro/Sistema (`theme-toggle.tsx`) sin desajuste de hidratación.
- Evidencia: 10 tests del motor, 2 de BD, E2E `forecast.spec.ts` y `theme.spec.ts`.
- Prisma `relationJoins`: los `include` ya no disparan la deprecación de `pg`
  ("client.query() when the client is already executing a query"); el chequeo del
  log del servidor E2E quedó sin excepciones.
- Menú lateral con scroll propio (estaba `overflow-visible` dentro de un aside
  `sticky h-screen`: los últimos enlaces quedaban cortados) y la sección activa se
  desplaza a la vista; E2E `navigation.spec.ts` a 1366×640. Difuminado en los
  bordes con contenido (`.nav-fade` + `data-fade-start/end`) en lugar de la barra.
- Barrido en tamaños Apple (iPhone SE/16/16 Pro Max, iPad mini, iPad Pro 11
  vertical/horizontal, MacBook Air): los `sr-only` absolutos dentro de tablas con
  `overflow-x-auto` sin posicionar ensanchaban el documento (se arrastraba 238 px en
  `/escenarios`); los contenedores de tabla ahora son `relative`.
- `SetupNeeded`: Ingresos/Gastos dicen qué falta (cuenta o categoría) con enlace.

### Rediseño neumórfico y plan por fases (rama `feat/ui-neumorfismo`)
- Rediseño "soft UI" de todas las páginas sobre primitivos nuevos (`Card`,
  `NativeSelect`, `EmptyState`, `TransactionRow`, `IconBubble`, `FormHeading`).
- F0: auditoría centralizada (`recordAudit`) y formateadores únicos (`lib/format.ts`).
- F1: editar y borrar gastos, ingresos, transferencias y presupuestos, con
  verificación de propiedad de cada id recibido (RLS no impide referenciar ids de
  otra organización en un insert/update), auditoría `before`/`after` en la misma
  transacción y versionado de asignaciones en `BudgetVersion`.
- Corregido: `createIncomeAction` no capturaba errores (una excepción rompía la
  página) y las acciones devolvían mensajes internos de Prisma al usuario.
- Evidencia: 13 tests de BD nuevos, E2E 14/14 (2 nuevos), bucle completo en verde.
- F2: saldos por cuenta (migración `2_account_opening_balance`, motor puro
  `account-balance.ts`), libro mayor `/cuentas/[id]`, archivar/restaurar con saldo
  0 y movimientos congelados, saldo total en el dashboard.
- Bugs encontrados por un chequeo nuevo del log del servidor E2E (el bucle ahora
  falla si aparecen): se pasaban `Decimal` de Prisma a Client Components; los
  formularios de edición cambiaban sus `defaultValue` al revalidar (aviso de Base
  UI); el botón de tema rompía la hidratación con el tema oscuro guardado (venía de
  `main`); `Promise.all` dentro de transacciones (deprecado en pg@9). Además,
  `formatMoney` mostraba `$-300.00`.
- Pendiente externo documentado en PROGRESS: Prisma 7.9 resuelve `include` en
  paralelo dentro de la transacción (misma deprecación de pg).
- Evidencia: 6 tests de BD y 10 del motor nuevos; E2E 17/17 (3 nuevos).
- F3: notificaciones. Campana con contador (layout raíz), bandeja `/notificaciones`
  (leer, leer todas, archivar, archivadas) y matriz de preferencias
  `/ajustes/notificaciones` (INAPP/EMAIL × tipo de alerta). `syncBudgetAlerts`
  ahora respeta la preferencia in-app de cada miembro (por defecto activada; los
  canales externos siguen siendo opt-in, regla única en `defaultEnabled`). Sin
  `RESEND_API_KEY` el correo se escribe en el log en desarrollo/test.
- Corregido: `RESEND_FROM_EMAIL` vacío dejaba el remitente vacío (`??` → `||`).
- Evidencia: 4 tests de BD (aislamiento entre miembros, cron respeta
  preferencias), 11 unitarios nuevos, E2E `notifications.spec.ts` (2); cron real
  contra la BD de desarrollo creó 3 notificaciones visibles en la campana.
- F4: metas financieras. Migración `3_goal_contributions` (historial con RLS por
  organización; `currentAmount` se mantiene en la misma transacción; no se
  permite quedar en negativo). Motor puro `lib/core/goals/goal-progress.ts`:
  % logrado, aporte mensual necesario, ritmo y fecha estimada. El recorrido en
  navegador encontró que el monto inicial contaba como ritmo y una meta recién
  creada salía "Atrasada": ahora el aporte inicial se marca `isOpening`, el ritmo
  se promedia sobre la vida de la meta (1–3 meses) y existe el estado NEW.
- Evidencia: 12 tests del motor, 5 de BD (incluye aislamiento entre
  organizaciones), E2E `goals.spec.ts`; suite 20/20.
- F5: movimientos recurrentes. Migración `4_recurring_occurrences`
  (`RecurringRule.startDate/createdById`; tabla `recurring_occurrences` con
  unicidad (regla, fecha) y RLS). Motor `lib/core/recurring/schedule.ts`
  (ocurrencia n = inicio + n períodos: fin de mes y bisiesto correctos; atrasos
  limitados a 12). Cron `/api/cron/recurring` en `vercel.json`, idempotente vía
  `createMany({ skipDuplicates })`; una referencia inválida (cuenta archivada)
  deja la ocurrencia pendiente en vez de perderla. `isAuthorizedCronRequest`
  compartido por ambos crons, con comparación de tiempo constante.
- Evidencia: 7 tests del motor, 6 de BD (idempotencia, corrida concurrente,
  pendientes, aislamiento), 2 del helper de cron, E2E `recurring.spec.ts`;
  suite 21/21.
- F6: importación CSV sin dependencias nuevas ni migración. `lib/core/import/`:
  parser RFC 4180 con detección de separador, montos en formatos locales,
  fechas que rechazan días imposibles, vista previa con huella de duplicados
  (contra la base y dentro del archivo) y reglas por subcadena normalizada (no
  regex: sin riesgo de ReDoS). `importRepository.commit` rehace la vista previa
  en el servidor y corre todo-o-nada; una subcategoría se guarda bajo su padre.
  Límite 500 KB / 2000 filas (el cuerpo de una Server Action es 1 MB).
- Bug encontrado en el navegador: React 19 reinicia el formulario tras una
  `action`; la vista previa devolvía las columnas a "Elegir…" en el DOM y el
  servidor coercía "" a la columna 0. Ahora se envía con `startTransition` y el
  servidor rechaza columnas vacías o repetidas.
- Evidencia: 27 tests del núcleo, 5 de BD, E2E `import.spec.ts`; suite 22/22.
- F7: escenarios sin migración (el modelo `Scenario` ya existía con RLS).
  `lib/core/scenarios/simulate.ts` es puro y reutiliza `computeCategoryStatus`,
  `projectClosingSpend` y `evaluateCategoryAlerts`: con ajuste 0 coincide con el
  motor de presupuesto (test). El gasto extra entra como comprometido (no se
  extrapola). Corre en el navegador para la vista en vivo y en el servidor al
  guardar; el JSON guardado se relee con Zod. `scenarioRepository` guarda
  base/ajustes/resultado, descarta categorías ajenas al presupuesto y audita
  `SCENARIO_CREATED`/`SCENARIO_DELETED`. Rutas `/escenarios` y `/escenarios/[id]`
  (al guardarlo frente a los datos de hoy).
- Evidencia: 4 tests del motor, 3 de BD (incluye aislamiento), E2E
  `scenarios.spec.ts`; suite 23/23.
- F8: reportes sin dependencias nuevas. `lib/core/reports/` (agregador puro:
  totales, por categoría con % de su tipo, meses vacíos incluidos; CSV RFC 4180
  con neutralización de fórmulas). `reportRepository.build` filtra por cuenta y
  categoría (incluye subcategorías) bajo RLS; tope 20 000 movimientos. Filtros
  compartidos página/exportación (`parseReportFilters`: corrige y avisa fechas
  inválidas, rango invertido o > 5 años). Route handler `/reportes/export`
  autenticado (BOM UTF-8, `no-store`). Impresión: `print:hidden` en el shell y
  CSS `@media print` sin sombras.
- Bug encontrado en el navegador: el rango terminaba a las 00:00 del último día
  y dejaba fuera movimientos guardados con hora ese día (los del seed). Ahora
  es `< hasta + 1 día`, con test de regresión.
- Evidencia: 7 tests del núcleo, 3 de filtros, 3 de BD (con aislamiento), E2E
  `reports.spec.ts` (descarga y valida el CSV; emula `print`); suite 24/24.
- F9: modo empresa. Migración `5_invitations` (modelo `Invitation`, con RLS).
  `lib/core/permissions.ts`: matriz pura rol × permiso (7 permisos), roles
  asignables y quién gestiona a quién. `authorize(permiso)` es la primera línea
  de **todas** las Server Actions (reemplaza a `getCurrentUserContext` en
  `lib/data/*/actions.ts`); un test estático compara cada acción exportada con
  el permiso esperado y falla ante una acción nueva sin registrar.
  Organización activa en cookie httpOnly, siempre validada contra `Membership`.
  Invitaciones: token `<orgId>.<secreto>` (se guarda solo el SHA-256; el orgId
  permite buscarla bajo RLS), una vez, 7 días, mismo email que la sesión.
  Login con `next` seguro (`safeNextPath`) para volver a la invitación.
  `sendEmail` genérico (verificación e invitaciones) y corrección del `??` en
  `RESEND_FROM_EMAIL` del correo de verificación. UI: selector de organización,
  `/organizacion`, `/invitacion/[token]`, `ReadOnlyNotice` y
  `EditableItem readOnly` en todas las páginas con formularios.
- Evidencia: 44 tests de la matriz, 2 de redirección, 3 de correo, 14 del test
  estático de acciones, 6 de BD (incluye aislamiento por RLS de invitaciones),
  E2E `organizations.spec.ts` (un Empleado rebajado a Visor con el formulario
  abierto recibe el rechazo del servidor); suite 25/25.
- F10: auditoría general. `categoryRepository.create/deactivate` auditan
  (`CATEGORY_CREATED`, `CATEGORY_DEACTIVATED`), validan pertenencia del padre y
  de la categoría a la organización y usan errores de dominio (las acciones
  pasan por `actionError`: ya no se filtran mensajes internos). Se quitó
  `categoryRepository.rename`, sin uso. Test estático
  `audit-coverage.test.ts`: todo método de repositorio que escribe debe llamar
  a `recordAudit` o figurar en una lista de exenciones con su razón
  (notificaciones personales, alertas del cron, contabilidad del cron de
  recurrentes); también exige texto legible para cada tipo de entidad.
  Migración `6_audit_log_index` (`audit_logs(organizationId, createdAt)`).
  `auditRepository.list/filterOptions` y `lib/core/audit/diff.ts` (diferencia
  campo a campo). Página `/auditoria` (permiso `audit:read`; enlace en la
  navegación solo para quien lo tiene) con filtros por entidad, persona y
  fechas, paginación y tabla antes/después; los ids de cuentas y categorías
  se muestran con su nombre (búsqueda acotada a la organización).
- Evidencia: 3 tests del diff, 4 de cobertura estática, 4 de BD de la
  auditoría (orden, filtros, paginación, nombres, aislamiento entre
  organizaciones), 2
  de BD de categorías; E2E `audit.spec.ts` (editar un gasto y ver el cambio de
  monto) y `organizations.spec.ts` ampliada (un Visor no ve la auditoría).
- F11: seguridad. **Hallazgo corregido:** el limitador de Better Auth solo corre
  en su router HTTP, y `signIn`/`signUp` son Server Actions que llaman a
  `auth.api.*`: el login no tenía límite. Ahora los límites son hooks de Better
  Auth (`lib/data/auth/auth-rate-limit.ts`), que corren igual para
  `/api/auth/*` y para `auth.api.*`. Solo cuentan los intentos **fallidos**
  por cuenta (10 en 10 min), y un login correcto reinicia el contador. Con
  IP de confianza, el límite estricto es por cuenta+IP, con 50 por cuenta y
  60 intentos/10 min y 10 registros/h por IP. La IP solo se usa si la fija un
  proxy de confianza (Vercel o `TRUSTED_PROXY_IP_HEADER`); si no, no se limita
  por una IP falsificable. Migración `7_rate_limits`: `rate_limits` (almacén
  del limitador genérico de Better Auth, que poda por su ventana) y
  `auth_attempt_limits` (límites propios, atómicos con `FOR UPDATE`); ambas
  sin RLS, exentas en `evals/rls-allowlist.ts` (H32). Regla pura
  `lib/core/rate-limit.ts`. CSP con nonce por pedido en `proxy.ts`
  (`lib/core/security/csp.ts`): scripts solo propios o con nonce y
  `strict-dynamic`, sin `unsafe-inline`; estilos con `unsafe-inline`, porque
  Recharts y next-themes inyectan `<style>` sin nonce (verificado en el
  navegador); `frame-ancestors 'none'`, `object-src 'none'`, y
  `upgrade-insecure-requests` solo por HTTPS. `Permissions-Policy` y
  `Cross-Origin-Opener-Policy` en `next.config.ts`. Enlace de invitación:
  `BETTER_AUTH_URL` y luego `VERCEL_URL`; en producción nunca el header `Host`.
  Importación: la descripción se recorta a 200 caracteres en la vista previa,
  así reimportar una línea larga ya no la duplica (hallado por la revisión).
- Evidencia: revisión de seguridad de la rama sin hallazgos de confianza ≥ 8;
  revisión de código (5 hallazgos importantes y 2 menores, todos
  corregidos); gitleaks (G5) limpio en árbol e historial; 5 tests de la regla, 4 de la CSP,
  5 de BD del limitador (10 pedidos simultáneos → pasan exactamente 3;
  consultar sin consumir; reiniciar; IP sin proxy ignorada), 1 de importación;
  E2E `security.spec.ts` (cabeceras, cero violaciones de CSP en 9 páginas,
  bloqueo tras 10 intentos fallidos).
- F12: cierre. `docs/ARCHITECTURE.md` §N pasa a ser la fuente del roadmap con
  la tabla real de 24 fases (antes remitía a PROGRESS, que remitía a §N);
  §G/§J describen los crons diarios reales, §I queda como Fase 23, y §L/§M
  reflejan permisos, auditoría, CSP y límites de intentos. Se corrigió "cada 6
  horas" en el changelog de usuario. Pedido consolidado para `FUTURE_MAP.md`
  (de A8) en HANDOFF H33. Regresión completa en verde.

## 2026-12-04

### Fase A — bucle de verificación local
- Postgres efímero en Docker para tests, `npm run verify` (lint → tipos → BD →
  tests → build) y guardrail que impide correr tests de BD fuera de localhost.
- El bucle encontró un test dependiente de la fecha en `alerts-repository.test.ts`
  (corregido).

### Salida de Supabase: Postgres propio + Better Auth
- BD: Postgres 17 en Docker (dev 54320, tests 54329) con
  `scripts/db/bootstrap.ts` (migraciones + RLS + `app_user`).
- Auth: Better Auth (migración `1_better_auth`), confirmación de email por
  Resend, organización personal vía hook. Eliminado todo `@supabase/*`.
- Deuda saldada: `postinstall` en clon limpio, SQL de migraciones sin ruido de
  dotenv, RLS idempotente, permisos por defecto para `app_user`, seed con
  usuario demo usable y restringido a localhost.
- Verificado: `verify` verde (83/83) + flujo de auth por HTTP (13/13) y en
  navegador (Playwright) por los formularios reales.

### Fase B (aporte de esta sesión) y correcciones de dominio
- La Fase B (E2E + future map) es del agente A8 (HANDOFF H10). Esta sesión
  agregó `npm run db:seed:alertas` e hizo QA en navegador de alertas y
  redistribución (pendiente desde agosto).
- La QA destapó que el monto de redistribución sugerido no sacaba a la
  categoría de riesgo (ignoraba que mover dinero sube lo asignado) y podía
  vaciar a la donante. Corregido con TDD (tests en rojo contra el código viejo).
- Porcentajes mostrados truncados (`displayPercent`): 84.99% ya no aparece como
  "85%". Key estable en el botón de redistribución. Nombres de proyecto propios
  en los docker-compose (evita borrar la base de dev con `--remove-orphans`).
- `verify` verde: 90/90.

## 2026-08-24

### Sesión de QA en navegador — bloqueada de nuevo por la extensión de Chrome

Se intentó cerrar el checklist pendiente de "Qué falta probar" (dark mode,
paneles de alertas/recomendaciones, aplicar redistribución) con la extensión
de Chrome ya disponible como herramienta. Bloqueada de nuevo: las
herramientas `mcp__claude-in-chrome__*` cargaron correctamente, pero
`list_connected_browsers` devolvió `[]` — ninguna instancia de la extensión
está conectada a la cuenta todavía (bloqueo distinto al de sesiones
anteriores, donde las herramientas ni siquiera estaban disponibles; el
resultado práctico es el mismo).

- No se creó ningún dato de prueba real en Supabase (sin navegador no hay
  forma de pasar por el registro/login real).
- Se dejó preparado un plan concreto de datos de prueba para disparar una
  alerta real y una recomendación de redistribución real en cuanto se
  desbloquee: categoría "Comida" al 90% de uso (dispara `THRESHOLD`/`RISK`) +
  "Transporte" con sobrante (actúa de donante, sugiere mover $5). Detalle en
  `docs/PROGRESS.md`.
- Servidor de desarrollo (`npm run dev`, puerto 3000) quedó corriendo en
  segundo plano por si se retoma pronto.

## 2026-08-21

### Conectividad Supabase confirmada + endurecimiento de redistribución

Retomando la sesión anterior según `docs/PROGRESS.md`: se corrió
`npm run test && npm run lint && npm run build` (limpios) y se confirmó que
el corte hacia el puerto de Postgres de Supabase (5432/6543) era transitorio
— `Test-NetConnection` abrió TCP en ambos puertos y `RUN_DB_TESTS=true npm
run test` pasó 73/73 (el primer intento dio timeout de 5000ms en dos tests
por arranque en frío de la conexión, no un problema real).

- **`reallocation-repository.apply` endurecido** (TDD: test nuevo en rojo,
  confirmado, luego implementación mínima, 73/73 en verde): el monto ahora se
  valida contra el *disponible real* de la asignación donante (asignado −
  gastado en el período del presupuesto vigente, calculado con
  `tx.expense.aggregate` filtrado por `categoryId` y el rango de fechas del
  presupuesto) en vez de solo contra lo asignado. Antes era posible mover más
  dinero del que en realidad quedaba disponible si la categoría donante ya
  tenía gastos registrados. Mensaje de `ReallocationExceedsAvailableError`
  actualizado para reflejar "disponible" en vez de "asignado".
- Pruebas de navegador (dark mode, paneles de alertas/recomendaciones)
  quedaron bloqueadas esta sesión: la extensión de Chrome no estaba
  conectada. Servidor de desarrollo (`npm run dev`) sí se dejó corriendo.

### Fase 9 — Cron de alertas: persistencia + wiring a Vercel

Con la conectividad confirmada, se implementó lo que faltaba de Fase 9
(persistencia de alertas + cron), dejando fuera del alcance los providers
reales de Email/WhatsApp (no hay `NotificationProvider` conectado a Resend
todavía — ver `docs/ARCHITECTURE.md` §I/§M):

- **`lib/data/repositories/alerts-repository.ts`** (nuevo, TDD: 2 tests en
  rojo confirmados antes de implementar): `syncBudgetAlerts(tx,
  organizationId)` corre las 4 reglas de `budget-alert-engine.ts` contra el
  presupuesto activo y persiste en `BudgetAlert`. Anti-spam vía `dedupeKey`
  compuesto (`${allocationId}:${dedupeKey del motor}`, ya que el dedupeKey del
  motor no distingue categorías por sí solo): solo crea una `Notification`
  in-app cuando el bucket es nuevo o se reabre tras estar `RESOLVED`; una
  alerta activa que deja de dispararse se marca `RESOLVED` automáticamente.
- **`app/api/cron/alerts/route.ts`** (nuevo): itera todas las organizaciones
  (cada una en su propia transacción vía `withOrgContext`) y llama a
  `syncBudgetAlerts`. Protegido por `CRON_SECRET` — sin la variable
  configurada, rechaza todo con 401 (fail closed). Probado a mano contra el
  dev server: 401 sin header, 200 con el header correcto.
- **`vercel.json`** (nuevo): cron cada 6 horas (`0 */6 * * *`; luego pasó a
  diario, `0 12 * * *`, porque el plan Hobby de Vercel no admite más) apuntando a
  `/api/cron/alerts` — ajustar si el proyecto termina en el plan Hobby de
  Vercel (limita cron jobs a una vez al día).
- **`proxy.ts`**: se excluyó `/api` del matcher — sin esto, el middleware
  redirigía la ruta del cron a `/login` porque la trataba como página
  protegida por sesión de usuario, cuando en realidad se autentica sola vía
  `CRON_SECRET`.
- `CRON_SECRET` ya estaba en `.env.example`; se le puso un valor random en
  `.env.local` (solo para pruebas locales) — falta agregarlo en Vercel antes
  de desplegar (ver "Bloqueadores activos" en `docs/PROGRESS.md`).
- 75 tests en verde (antes 73). `lint`/`build` limpios, incluida la ruta
  nueva (`ƒ /api/cron/alerts` en la salida de `next build`).

**Hallazgo no relacionado, documentado pero no resuelto**: al correr el cron
contra Supabase real para probarlo, apareció que el proyecto tiene ~70
organizaciones de prueba acumuladas — los tests de integración existentes
(`reallocation-repository`, `dashboard-repository`, `rls-isolation`) crean
usuarios/organizaciones reales y nunca los borran. Se le agregó cleanup
(`afterEach`) solo a `alerts-repository.test.ts` (el archivo nuevo de esta
sesión); el resto queda igual, pendiente de decidir con el usuario. Detalle en
`docs/PROGRESS.md`, "Bloqueadores activos".

## 2026-08-19

### Motores de alertas y recomendaciones conectados a UI (con redistribución auditada)

Continuación de la sesión de producción de hoy. Detalle completo en
`docs/PROGRESS.md` ("Motores de alertas y recomendaciones — ahora conectados a
UI"); resumen:

- `lib/data/repositories/insights-repository.ts` (nuevo): punto único donde
  `budget-alert-engine.ts` y `recommendation-engine.ts` — ambos existían desde
  ayer como lógica pura testeada, pero huérfanos, sin nada que los invocara —
  se conectan al `DashboardSummary` real.
- `components/dashboard/alerts-panel.tsx` y `recommendations-panel.tsx`
  (nuevos) en el dashboard, con estado positivo explícito ("Todo en orden")
  cuando no hay nada que mostrar.
- Redistribución asistida: `apply-reallocation-button.tsx` (confirmación de
  dos pasos) → Server Action `applyReallocationAction` →
  `reallocation-repository.ts`, que mueve el monto entre dos
  `Budget2CategoryAllocation` y registra `BudgetReallocation` + `AuditLog` en
  la misma transacción. Nunca se mueve dinero sin confirmación explícita del
  usuario (guardrail del brief original, sección 25-26, 110).
- Fix de tooling: `vitest.config.mts` no cargaba `.env.local` — el flujo
  documentado (`RUN_DB_TESTS=true npm run test`) nunca había llegado a
  conectar con Supabase realmente. Corregido.
- 72 tests en verde (antes 62), incluyendo 3 nuevos de integración contra
  Supabase real para `reallocation-repository`. `lint` y `build` limpios.
- **Pendiente**: prueba manual en navegador (solo se verificó con
  build/tests), cron de Vercel para las alertas (Fase 9), endurecer la
  validación de `reallocation-repository` contra el disponible real
  (asignado − gastado) en vez de solo lo asignado.

### Producción: desbloqueo y endurecimiento de Fases 1-8

Sesión enfocada en llevar lo ya construido a producción — sin agregar fases
nuevas del roadmap. Detalle completo del porqué y los bugs encontrados en
`docs/PROGRESS.md` y `docs/ARCHITECTURE.md` §K; resumen aquí:

- **Migraciones**: `prisma.config.ts` corregido para Prisma 7 (usa
  `DIRECT_URL`, sin shadow database, que Supabase no permite crear). Migración
  inicial generada y aplicada contra el proyecto Supabase real
  (`nosbybetdmmkoyvlqomz`) — 24 tablas.
- **RLS activo de verdad**: rol `app_user` creado sin `BYPASSRLS`. Los 7
  repositorios de `lib/data/repositories/` refactorizados para recibir el
  `TransactionClient` de `withOrgContext` en vez de importar `prisma` directo —
  ahora es el patrón obligatorio. `prisma/rls-policies.sql` tenía 5 bugs reales
  nunca antes probados contra Postgres (columnas snake_case vs. camelCase,
  `uuid` vs. `text`, dos tablas con relación indirecta sin policy correcta, y
  una policy en `memberships` que rompía el login por completo) — los cinco
  corregidos y verificados con 3 tests de aislamiento nuevos
  (`RUN_DB_TESTS=true npm run test`).
- **Auth**: `app/auth/callback/route.ts` (Route Handler para confirmación de
  email, antes no existía). `signUp` maneja el estado "confirma tu correo"
  cuando `Confirm email` está activo en Supabase (antes redirigía como si
  hubiera sesión). Provisioning del usuario (`ensureUserProvisioned`) separado
  del camino de lectura (`getCurrentUserContext`, ahora con `cache()`) —
  arregla una race condition real que rompía el login (dos requests
  concurrentes chocando en el mismo `INSERT`).
- **Bug de fechas**: `Intl.DateTimeFormat` sin `timeZone: "UTC"` mostraba un
  día antes del ingresado en presupuestos/gastos/ingresos/transferencias
  cuando el proceso corre en timezone negativo. Corregido en los 4 lugares.
- **UI**: `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`,
  `app/loading.tsx` (ninguno existía). Cabeceras de seguridad en
  `next.config.ts`. Dark mode con `next-themes` (los estilos `.dark` ya
  existían en `globals.css` pero nada los activaba) — build/lint limpios,
  pendiente clickearlo en el navegador (ver nota de conectividad abajo).
- **Rendimiento**: N+1 del dashboard resuelto — `dashboard-repository.ts`
  pasó de una query por categoría a un solo `groupBy`, con test de integración
  nuevo (`dashboard-repository.test.ts`) sin correr todavía contra la DB real
  (ver nota de conectividad abajo).
- **CI**: `.github/workflows/ci.yml` (lint + test + build en cada push/PR),
  verificado localmente simulando el entorno de CI (solo env vars placeholder,
  sin `.env.local`).
- Camino feliz completo (registro → login → categorías → presupuesto → gasto →
  ingreso → transferencia → dashboard) probado en navegador real, en local,
  incluyendo los casos de rechazo (asignación excedida, categoría con uso) —
  esta pasada fue **antes** de agregar dark mode y el fix del N+1, ver arriba.
  **Pendiente**: repetirlo contra el deploy de Vercel — las variables de
  entorno de producción todavía no están actualizadas.
- **Conectividad**: a mitad de sesión se cortó el acceso al puerto de Postgres
  de Supabase (5432/6543) — HTTPS y el resto de internet seguían funcionando,
  así que no parece ser un problema del proyecto. Quedaron sin re-verificar
  contra DB real: dark mode en navegador, `RUN_DB_TESTS=true npm run test`
  con el código final, y el deploy de Vercel. Detalle en `docs/PROGRESS.md`.

## 2026-08-18

### Arquitectura aprobada
- Se definió y aprobó la arquitectura completa del proyecto a partir del brief
  original (125 secciones): resumen del sistema, stack, modelo de datos,
  motores de cálculo/alertas/recomendaciones, multi-tenancy, seguridad,
  estrategia de Vercel, MVP y roadmap de 24 fases.
- Decisiones clave tomadas con el usuario: Supabase (Postgres + Auth) como
  proveedor único, `Income`/`Expense`/`Transfer` como entidades separadas (no
  una tabla `Transaction` unificada), Resend para email, USD como moneda base.
- Arquitectura copiada a `docs/ARCHITECTURE.md` (no depende del plan de la
  sesión de Claude Code, que no persiste).

### Fase 1 — Setup del proyecto
- Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui (Base UI)
  + Vitest inicializados.
- Deuda técnica resuelta antes de seguir: `.gitignore` corregido (ocultaba
  `.env.example` por error), warning de config de Vitest resuelto (renombrado
  a `.mts`), boilerplate de `create-next-app` reemplazado.

### Fase 2 — Base de datos
- `prisma/schema.prisma` completo: 22 entidades (`User`, `Organization`,
  `Membership`, `Account`, `Category`, `Budget`, `Budget2CategoryAllocation`,
  `BudgetVersion`, `Expense`, `Income`, `Transfer`, `RecurringRule`,
  `CategoryRule`, `BudgetReallocation`, `FinancialGoal`, `Scenario`,
  `AlertRule`, `BudgetAlert`, `Recommendation`, `NotificationPreference`,
  `Notification`, `AuditLog`).
- Adaptado a **Prisma 7**: el datasource ya no vive en `schema.prisma`, se
  movió a `prisma.config.ts` + `lib/data/prisma.ts` (cliente con
  `@prisma/adapter-pg`, driver adapter obligatorio desde Prisma 7).
- `prisma/rls-policies.sql`: políticas RLS por `organization_id` usando una
  variable de sesión (`app.current_organization_id`) fijada por transacción
  (`lib/data/with-org-context.ts`) — funciona con conexiones Prisma, a
  diferencia de depender solo de `auth.uid()` de Supabase.
- `prisma/seed.ts`: datos demo mínimos (usuario, organización personal,
  categorías base, una cuenta).

### Motores de dominio puros (Fases 8, 9, 14) — con tests
- `lib/core/money.ts`: aritmética monetaria en centavos enteros (sin
  `decimal.js`, cero dependencias externas en `lib/core`).
- `lib/core/budget-engine.ts` + `budget-status.ts`: estado de categoría,
  proyección lineal, variación, disponible diario, validación de
  asignaciones. Tests verificados contra los ejemplos numéricos exactos del
  brief (secciones 4, 16, 19, 21-22, 23, 64, 107) y casos extremos
  (presupuesto 0, primer/último día, meses de 28 días).
- `lib/core/alerts/budget-alert-engine.ts`: 4 reglas (THRESHOLD/PROJECTION/
  VELOCITY/IDLE) + dedupe anti-spam (`shouldNotify`).
- `lib/core/recommendations/recommendation-engine.ts`: riesgo de
  sobrepresupuesto, bajo uso, gasto acelerado, oportunidades de
  redistribución — con guardrail explícito contra sugerencias tipo "invierte
  en X".
- `lib/core/notifications/*`: abstracción `NotificationProvider` +
  `NotificationService` (Open/Closed — agregar WhatsApp no toca el servicio).
- Total: 58 tests pasando en `lib/core/`.

### Fases 3-7 — Auth, CRUD y Dashboard
- **Auth**: `lib/data/supabase/{client,server}.ts`, `proxy.ts` (protección de
  rutas — ya migrado de la convención `middleware.ts`, deprecada en Next.js
  16), `lib/data/auth/get-current-user-context.ts` (crea la organización
  personal automáticamente al primer login), Server Actions de
  login/registro/logout.
- **Categorías**: CRUD + subcategorías (máx. 2 niveles) + desactivación con
  confirmación si tiene gastos asociados.
- **Presupuestos**: creación con validación de asignación vs. total (usa
  `validateAllocations`, ya testeado en el motor).
- **Cuentas, Gastos, Ingresos, Transferencias**: repositorios Prisma +
  Server Actions validadas con Zod + UI.
- **Dashboard**: tarjetas resumen (ingresos/gastos/disponible/% usado/
  categoría en riesgo/mayor ahorro), 2 gráficos con Recharts (presupuesto vs.
  gasto, distribución por categoría con semáforo de estado) usando la paleta
  validada del skill `dataviz`, recomendaciones conectadas con datos reales.
- Todo el código pasa `lint`/`build`/`test`, pero **no se había probado en un
  navegador real hasta el despliegue de hoy**.

### Documentación
- `README.md` reescrito: stack, principios de diseño, setup, estructura,
  regla de dependencia (`lib/core` nunca importa de `lib/data`), sección de
  despliegue en Vercel.
- `docs/ARCHITECTURE.md`: arquitectura aprobada completa (copiada del plan).
- `docs/PROGRESS.md`: estado por fase, bloqueadores, decisiones técnicas no
  obvias, checklist de qué probar.

### Despliegue en Vercel — depuración de errores reales
El usuario conectó el repo a Vercel (vía integración de Vercel Marketplace
con Supabase, proyecto `Gestion_Presupuestaria`, región `us-east-1`) y el
primer deploy falló. Se depuró en vivo con acceso al navegador:

1. **`postinstall: prisma generate` agregado a `package.json`** — sin esto,
   Vercel nunca genera el cliente de Prisma en el build.
2. **Variables de entorno vacías**: la integración de Vercel-Supabase había
   creado las filas `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` en Vercel,
   pero **sin valor real** (el campo mostraba solo un placeholder de ejemplo
   tipo `postgres://user:pass@db.example.com:5432/app`, indistinguible a
   simple vista de un valor real truncado). Se completaron con los datos
   reales del proyecto Supabase (`nosbybetdmmkoyvlqomz`, pooler
   `aws-0-us-east-1.pooler.supabase.com`).
   - **Gotcha descubierto**: el formulario de "Edit" de Vercel falló en
     guardar silenciosamente varias veces (sin error visible, pero el valor
     no persistía — se detectó porque la fila seguía diciendo "Added Xm ago"
     en vez de "Updated"). Hubo que re-verificar cada variable después de
     guardarla.
   - Usar la referencia del elemento (`ref_id` de `find`/`read_page`) para
     hacer click en el campo `Value` fue más confiable que coordenadas de
     pantalla para pegar (`ctrl+v`) el contenido copiado desde Supabase.
3. **Framework Preset incorrecto**: el proyecto en Vercel estaba configurado
   como **"Create React App"** en vez de **"Next.js"** (probablemente un
   default incorrecto de la integración de marketplace). Esto hacía que
   Vercel buscara una carpeta de salida `build` (convención de CRA) que
   nunca existía, con el build de Next.js ya completo. Se corrigió en
   Project Settings → Build and Deployment → Framework Preset → Next.js.
4. Con los 3 puntos anteriores corregidos, el deploy quedó en estado
   **Ready** y `https://bacss-gestion-presupuestaria.vercel.app` sirve la
   página de login correctamente (proxy.ts redirige sin sesión, como se
   diseñó).

**Pendiente para la próxima sesión** (ver `docs/PROGRESS.md` para el detalle):
- Correr las migraciones de Prisma contra la base de datos real
  (`npm run db:migrate`) — la base de datos todavía no tiene tablas, así que
  registro/login fallarán al intentar crear el `User` en Prisma aunque
  Supabase Auth en sí funcione.
- Aplicar `prisma/rls-policies.sql` y crear el rol de Postgres sin
  `BYPASSRLS` para `DATABASE_URL`.
- Probar el flujo completo end-to-end en producción (registro → categorías →
  presupuesto → gastos → dashboard).
- Wiring del cron de alertas (Fase 9) — el motor ya existe y está testeado,
  falta el Route Handler + `vercel.json` con `crons`.
