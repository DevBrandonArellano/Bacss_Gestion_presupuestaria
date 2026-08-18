# Changelog

> Registro cronológico de lo que se hizo sesión a sesión. A diferencia de
> `docs/PROGRESS.md` (estado actual, se sobrescribe), este archivo es un
> historial — nunca se borra, solo se agregan entradas nuevas arriba.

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
