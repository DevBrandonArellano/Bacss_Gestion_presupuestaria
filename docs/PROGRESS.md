# Estado de avance

> Última actualización: 2026-08-18. Este documento existe para retomar el trabajo
> sin perder contexto entre sesiones. Actualízalo cada vez que se cierre una fase.

## Cómo retomar el trabajo

1. Lee `docs/ARCHITECTURE.md` si necesitas recordar una decisión de diseño.
2. Revisa la tabla de fases abajo para saber qué sigue.
3. Corre `npm run test && npm run lint && npm run build` antes de seguir — si algo
   falla, arreglarlo es prioridad sobre avanzar una fase nueva.
4. El bloqueador #1 en este momento es tener un proyecto Supabase real (ver
   "Bloqueadores" abajo). Sin eso, `npm run dev` no puede autenticar de verdad ni
   leer/escribir datos, aunque todo el código ya está escrito y compila.

## Bloqueadores activos

- **No existe un proyecto Supabase real todavía.** `.env.local` tiene valores
  placeholder (`localhost`) solo para que `prisma generate`/`prisma format`
  funcionen. Falta:
  1. Crear el proyecto en https://supabase.com/dashboard.
  2. Completar `.env.local` con `NEXT_PUBLIC_SUPABASE_URL`,
     `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL` (pooled, puerto 6543),
     `DIRECT_URL` (directa, puerto 5432).
  3. Correr `npm run db:migrate` (crea las tablas) y luego aplicar
     `prisma/rls-policies.sql` con
     `npx prisma db execute --file prisma/rls-policies.sql --schema prisma/schema.prisma`.
  4. **Importante**: crear un rol de Postgres de aplicación sin `BYPASSRLS` para
     `DATABASE_URL` — el rol `postgres` por defecto de Supabase ignora RLS. Ver la
     nota al principio de `prisma/rls-policies.sql`.
  5. Correr `npm run db:seed` para tener datos demo.
  6. Activar el test de aislamiento RLS con `RUN_DB_TESTS=true npm run test`.

- **Ningún módulo se ha probado en un navegador real.** Todo el código pasa
  `lint`/`build`/`test` (verificación estática y de lógica pura), pero los
  formularios, el flujo de auth y los gráficos nunca se ejecutaron en un
  `npm run dev` real. Probar el "camino feliz" (registro → login → crear
  categorías → crear presupuesto → registrar gasto → ver dashboard) es el primer
  paso obligatorio en cuanto haya conexión a Supabase.

## Estado por fase (roadmap de 24 fases, ver `docs/ARCHITECTURE.md` §N)

| Fase | Estado | Notas |
|---|---|---|
| 1. Setup del proyecto | ✅ Hecho | Next.js 16 + TS + Tailwind + shadcn + Prisma + Vitest. Deuda técnica de la config inicial ya resuelta (`.gitignore`, warning de Vitest, boilerplate limpiado). |
| 2. Base de datos | 🟡 Schema listo, falta aplicar | `prisma/schema.prisma` completo (22 entidades), `prisma/rls-policies.sql` escrito. Falta correr contra una DB real (ver Bloqueadores). |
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
