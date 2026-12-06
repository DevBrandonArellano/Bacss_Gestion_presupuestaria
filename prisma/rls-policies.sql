-- Políticas RLS (Row Level Security) para aislamiento multi-tenant por organización.
--
-- Enfoque: la app (Server Actions/Route Handlers) siempre filtra por organizationId
-- a nivel de aplicación (capa lib/data) — esa es la barrera principal. RLS aquí es
-- una segunda barrera independiente: cada conexión de Prisma abre una transacción y
-- fija `app.current_organization_id` (ver lib/data/with-org-context.ts); las policies
-- rechazan cualquier fila que no pertenezca a esa organización, incluso si un bug de
-- la aplicación olvidara el filtro.
--
-- Ejecutar después de aplicar las migraciones de Prisma (lo hace
-- `scripts/db/bootstrap.ts`). Es idempotente: se puede re-aplicar sin borrar datos.
--
-- Tablas de autenticación (`sessions`, `auth_accounts`, `verifications`) NO
-- tienen RLS, por la misma razón que `users`/`memberships`: Better Auth las
-- consulta antes de saber a qué organización pertenece el usuario.
--
-- IMPORTANTE: el rol de Postgres que usa `DATABASE_URL` (runtime de la app) NO debe
-- tener BYPASSRLS ni ser dueño de las tablas (los superusuarios y dueños de tabla
-- ignoran RLS incluso con FORCE ROW LEVEL SECURITY). La app usa el rol `app_user`
-- (sin BYPASSRLS, lo crea `scripts/db/bootstrap.ts`) en DATABASE_URL; `DIRECT_URL`
-- (migraciones, seed, mantenimiento) usa el rol owner `postgres`.
--
-- NOTA: los ids (`id`, `organizationId`, `userId`, ...) son `String @default(uuid())`
-- en schema.prisma SIN `@db.Uuid`, así que Postgres los guarda como TEXT, no uuid —
-- `app.current_organization_id()` devuelve text para poder compararlos directo.
-- Los nombres de columna son camelCase (Prisma no define `@map` por campo), así que
-- hay que citarlos ("organizationId", no organization_id) o Postgres los pliega a
-- minúsculas y no encuentra la columna.

create schema if not exists app;

create or replace function app.current_organization_id() returns text as $$
  select nullif(current_setting('app.current_organization_id', true), '');
$$ language sql stable;

do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'accounts', 'payment_methods', 'categories', 'budgets',
      'expenses', 'incomes', 'transfers',
      'recurring_rules', 'recurring_occurrences', 'category_rules', 'budget_reallocations',
      'financial_goals', 'goal_contributions', 'scenarios', 'alert_rules', 'budget_alerts',
      'recommendations', 'audit_logs', 'invitations'
    ])
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('drop policy if exists org_isolation on %I', t);
    execute format(
      'create policy org_isolation on %I using ("organizationId" = app.current_organization_id())',
      t
    );
  end loop;
end $$;

-- budget_category_allocations no tiene organizationId propio — se relaciona vía
-- budgetId. budget_versions, a su vez, cuelga de una allocation (dos saltos).
alter table budget_category_allocations enable row level security;
alter table budget_category_allocations force row level security;
drop policy if exists org_isolation on budget_category_allocations;
create policy org_isolation on budget_category_allocations
  using (
    "budgetId" in (select id from budgets where "organizationId" = app.current_organization_id())
  );

alter table budget_versions enable row level security;
alter table budget_versions force row level security;
drop policy if exists org_isolation on budget_versions;
create policy org_isolation on budget_versions
  using (
    "allocationId" in (
      select bca.id from budget_category_allocations bca
      join budgets b on b.id = bca."budgetId"
      where b."organizationId" = app.current_organization_id()
    )
  );

-- memberships NO tiene RLS, a propósito (igual que users/organizations): resolver
-- a qué organización pertenece un usuario (lib/data/auth/get-current-user-context.ts)
-- es justamente lo que pasa *antes* de tener un organizationId con el cual fijar
-- app.current_organization_id — con RLS activo acá, ninguna sesión podría hacer
-- ese primer lookup (current_organization_id() sería NULL y ninguna fila
-- calificaría, incluso las del propio usuario). El filtro por userId ya lo aplica
-- la capa de aplicación (where: { userId }).

-- notifications / notification_preferences se filtran por userId (no tienen
-- organizationId propio).
alter table notifications enable row level security;
alter table notifications force row level security;
drop policy if exists own_notifications on notifications;
create policy own_notifications on notifications
  using (
    "userId" in (
      select "userId" from memberships where "organizationId" = app.current_organization_id()
    )
  );

alter table notification_preferences enable row level security;
alter table notification_preferences force row level security;
drop policy if exists own_notification_preferences on notification_preferences;
create policy own_notification_preferences on notification_preferences
  using (
    "userId" in (
      select "userId" from memberships where "organizationId" = app.current_organization_id()
    )
  );
