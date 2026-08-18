# Estado de avance

> Última actualización: 2026-08-18. Este documento existe para retomar el trabajo
> sin perder contexto entre sesiones. Actualízalo cada vez que se cierre una fase.
> Para el detalle cronológico de qué se hizo cada día, ver `docs/CHANGELOG.md`.

## Cómo retomar el trabajo

1. Lee `docs/ARCHITECTURE.md` si necesitas recordar una decisión de diseño.
2. Revisa la tabla de fases abajo para saber qué sigue.
3. Corre `npm run test && npm run lint && npm run build` antes de seguir — si algo
   falla, arreglarlo es prioridad sobre avanzar una fase nueva.
4. El bloqueador #1 en este momento es correr las migraciones contra la base de
   datos real (ver "Bloqueadores" abajo). El proyecto Supabase ya existe y el
   deploy de Vercel ya está en producción, pero la base de datos todavía no
   tiene tablas.

## Bloqueadores activos

- **El proyecto Supabase existe y Vercel ya despliega en producción**
  (`https://bacss-gestion-presupuestaria.vercel.app`, ver `docs/CHANGELOG.md`
  del 2026-08-18 para el detalle de la depuración del deploy), **pero la base
  de datos todavía no tiene tablas.** Falta:
  1. Correr `npm run db:migrate` (crea las tablas) con `DATABASE_URL`/
     `DIRECT_URL` reales en `.env.local` (proyecto `nosbybetdmmkoyvlqomz`,
     pooler `aws-0-us-east-1.pooler.supabase.com`).
  2. Aplicar `prisma/rls-policies.sql` con
     `npx prisma db execute --file prisma/rls-policies.sql --schema prisma/schema.prisma`.
  3. **Importante**: crear un rol de Postgres de aplicación sin `BYPASSRLS` para
     `DATABASE_URL` — el rol `postgres` por defecto de Supabase ignora RLS. Ver la
     nota al principio de `prisma/rls-policies.sql`.
  4. Correr `npm run db:seed` para tener datos demo.
  5. Activar el test de aislamiento RLS con `RUN_DB_TESTS=true npm run test`.
  6. Repetir los mismos pasos de migración contra la base de producción usada
     por Vercel (las variables ya están cargadas ahí, ver Environment
     Variables del proyecto en Vercel).

- **Ningún módulo se ha probado con datos reales todavía.** El deploy de
  Vercel ya sirve la página de login correctamente, pero como la base de
  datos no tiene tablas, registro/login fallarán al intentar crear el `User`
  en Prisma aunque Supabase Auth en sí responda. Probar el "camino feliz"
  (registro → login → crear categorías → crear presupuesto → registrar gasto
  → ver dashboard) es el primer paso obligatorio en cuanto estén las
  migraciones aplicadas.

## Estado por fase (roadmap de 24 fases, ver `docs/ARCHITECTURE.md` §N)

| Fase | Estado | Notas |
|---|---|---|
| 1. Setup del proyecto | ✅ Hecho | Next.js 16 + TS + Tailwind + shadcn + Prisma + Vitest. Deuda técnica de la config inicial ya resuelta (`.gitignore`, warning de Vitest, boilerplate limpiado). |
| 2. Base de datos | 🟡 Proyecto Supabase real existe, faltan migraciones | `prisma/schema.prisma` completo (22 entidades), `prisma/rls-policies.sql` escrito. Proyecto Supabase creado (`nosbybetdmmkoyvlqomz`) y conectado a Vercel, pero las migraciones no se han corrido — la DB no tiene tablas todavía (ver Bloqueadores). |
| 3. Autenticación | ✅ Código listo, sin probar | Supabase Auth, `proxy.ts`, creación automática de organización personal. No probado en navegador. |
| 4. Categorías | ✅ Código listo, sin probar | CRUD + subcategorías (máx. 2 niveles) + desactivación con confirmación si tiene gastos asociados. |
| 5. Presupuestos | ✅ Código listo, sin probar | Creación con validación de asignación vs. total (usa `validateAllocations`, testeado). |
| 6. Ingresos y gastos | ✅ Código listo, sin probar | Incluye Cuentas y Transferencias. |
| 7. Dashboard | ✅ Código listo, sin probar | Tarjetas resumen, 2 gráficos (Recharts, paleta validada con el skill dataviz), recomendaciones conectadas. |
| 8. Motor de presupuestos | ✅ Hecho y testeado | `lib/core/budget-engine.ts`, 100% de los ejemplos numéricos del brief verificados en tests. |
| 9. Motor de alertas | 🟡 Motor listo, falta wiring | `lib/core/alerts/budget-alert-engine.ts` testeado. **Falta**: Route Handler + Vercel Cron que lo invoque, persista `BudgetAlert`/`Notification` y dispare `NotificationService`. |
| 10. Proyecciones avanzadas | ⬜ Pendiente | El `committed` (gastos comprometidos) ya existe en el motor; falta calcularlo desde `RecurringRule` real. |
| 11. Preferencias de notificación | ⬜ Pendiente | Modelo `NotificationPreference` existe; falta UI y lógica de resolución real (hoy `NotificationService` solo tiene la interfaz + tests con fakes). |
| 12. Resúmenes periódicos | ⬜ Pendiente | — |
| 13. WhatsApp | ⬜ Pendiente | Abstracción lista (`NotificationProvider`); falta implementación real con Meta Cloud API. |
| 14. Motor de recomendaciones | ✅ Hecho y testeado | `lib/core/recommendations/recommendation-engine.ts`, conectado al dashboard. Falta historial multi-período (hoy `historicalAveragePercentUsed` nunca se pasa, así que `LOW_USAGE`/`ACCELERATED_SPENDING` no se disparan todavía en producción). |
| 15. Objetivos financieros | ⬜ Pendiente | Modelo `FinancialGoal` existe en el schema, sin repositorio/UI. |
| 16. Escenarios / simulador | ⬜ Pendiente | Modelo `Scenario` existe en el schema, sin repositorio/UI. |
| 17. Reportes exportables | ⬜ Pendiente | — |
| 18. Importación | ⬜ Pendiente | — |
| 19-23. Modo empresa / roles / aprobaciones / forecast / auditoría | ⬜ Pendiente | El modelo de datos ya soporta multi-tenant (`Organization`/`Membership`/roles), falta la UI y el enforcement de permisos. |
| 24. SaaS / billing | ⬜ Pendiente (fuera de alcance actual) | — |

## Decisiones técnicas relevantes tomadas durante la implementación

- **Prisma 7 cambió la config de datasource**: ya no va en `schema.prisma`, sino en
  `prisma.config.ts` + `lib/data/prisma.ts` (cliente con `@prisma/adapter-pg`,
  inyección explícita en vez de acoplarse al schema).
- **Aritmética monetaria sin librería externa**: `lib/core/money.ts` usa centavos
  enteros (`number`, seguro hasta 14 dígitos) en vez de `decimal.js`, para mantener
  `lib/core` con cero dependencias externas. Las conversiones a `Decimal` de Prisma
  ocurren solo en `lib/data`.
- **RLS con variable de sesión** (`app.current_organization_id`) en vez de depender
  únicamente de `auth.uid()` de Supabase — necesario porque las queries pasan por
  Prisma, no por PostgREST. Ver `lib/data/with-org-context.ts`.
- **`middleware.ts` → `proxy.ts`**: Next.js 16 deprecó la convención `middleware`;
  ya migrado. Corre en el runtime Edge por defecto (no importa Prisma, solo
  `@supabase/ssr`, que es compatible con Edge).
- **`postinstall: prisma generate`** en `package.json`: como el datasource ya no
  vive en `schema.prisma` sino en `prisma.config.ts` (Prisma 7), y ese archivo
  resuelve `DATABASE_URL`/`DIRECT_URL` de forma "eager" (lanza error si faltan,
  incluso solo para `generate`, que no necesita conexión real), **Vercel necesita
  esas dos variables configuradas también para el Build**, no solo para Runtime —
  si no, `npm install` falla antes de llegar a `next build`. Ver
  [Despliegue en Vercel](../README.md#despliegue-en-vercel) en el README.
- **Formularios sin componentes controlados de Base UI para `<select>`/checkbox**:
  se usan elementos HTML nativos estilizados con Tailwind en vez de los componentes
  shadcn `Select`/`Checkbox`, porque no se pudo verificar en navegador que el envío
  vía `FormData` (patrón usado en todas las Server Actions) funcione igual con los
  primitivos de Base UI. Si se decide adoptar `Select`/`Checkbox` de shadcn más
  adelante, probar el envío de formulario antes de reemplazar.
- **IDs de categoría no son necesariamente UUID**: `prisma/seed.ts` usa ids
  deterministas (`${organizationId}-Vivienda`) para que los `upsert` sean
  idempotentes. Por eso la validación Zod de referencias a categorías usa
  `z.string().min(1)` en vez de `.uuid()`.
- **Vercel: Framework Preset y variables de entorno vacías** — el proyecto en
  Vercel estaba en "Create React App" en vez de "Next.js" (rompía el build
  buscando una carpeta `build`), y varias env vars creadas por la integración
  de Vercel-Supabase quedaron sin valor real (solo el placeholder de
  ejemplo). Detalle completo de la depuración en `docs/CHANGELOG.md`
  (2026-08-18).

## Qué falta probar en cuanto haya Supabase real

- [ ] Registro → login → logout (incluye que se cree la `Organization` personal).
- [ ] Crear categoría, subcategoría, desactivar una con gastos asociados (debe
      pedir confirmación).
- [ ] Crear presupuesto con asignación que excede el total (debe rechazar con el
      monto exacto de exceso).
- [ ] Registrar un gasto y un ingreso, verificar que aparecen en el dashboard.
- [ ] Registrar una transferencia y confirmar que NO se cuenta como gasto.
- [ ] Verificar que el dashboard muestra el estado de categoría correcto (semáforo)
      y que los gráficos renderizan bien en light y dark mode.
- [ ] Test de aislamiento RLS (`RUN_DB_TESTS=true npm run test`) con dos
      organizaciones distintas.
