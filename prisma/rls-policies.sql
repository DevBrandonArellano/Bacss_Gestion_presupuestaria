-- Políticas RLS (Row Level Security) para aislamiento multi-tenant por organización.
--
-- Enfoque: la app (Server Actions/Route Handlers) siempre filtra por organizationId
-- a nivel de aplicación (capa lib/data) — esa es la barrera principal. RLS aquí es
-- una segunda barrera independiente: cada conexión de Prisma abre una transacción y
-- fija `app.current_organization_id` (ver lib/data/with-org-context.ts); las policies
-- rechazan cualquier fila que no pertenezca a esa organización, incluso si un bug de
-- la aplicación olvidara el filtro.
--
-- Ejecutar después de aplicar las migraciones de Prisma:
--   npx prisma db execute --file prisma/rls-policies.sql --schema prisma/schema.prisma
--
-- IMPORTANTE: el rol de Postgres que usa `DATABASE_URL` (runtime de la app) NO debe
-- tener BYPASSRLS ni ser dueño de las tablas (los superusuarios y dueños de tabla
-- ignoran RLS incluso con FORCE ROW LEVEL SECURITY). En Supabase, crear un rol de
-- aplicación dedicado sin BYPASSRLS y usarlo en DATABASE_URL; `DIRECT_URL`
-- (usada solo por Prisma Migrate) sí puede usar el rol owner/postgres.

create schema if not exists app;

create or replace function app.current_organization_id() returns uuid as $$
  select nullif(current_setting('app.current_organization_id', true), '')::uuid;
$$ language sql stable;

do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'accounts', 'payment_methods', 'categories', 'budgets',
      'budget_category_allocations', 'expenses', 'incomes', 'transfers',
      'recurring_rules', 'category_rules', 'budget_reallocations',
      'financial_goals', 'scenarios', 'alert_rules', 'budget_alerts',
      'recommendations', 'audit_logs'
    ])
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format(
      'create policy org_isolation on %I using (organization_id = app.current_organization_id())',
      t
    );
  end loop;
end $$;

-- memberships se filtra por user_id además de organization_id (un usuario ve sus
-- propias membresías; el acceso a otras membresías de la misma organización se
-- resuelve en la capa de aplicación con el rol correspondiente).
alter table memberships enable row level security;
alter table memberships force row level security;
create policy org_isolation on memberships
  using (organization_id = app.current_organization_id());

-- notifications / notification_preferences se filtran por user_id (no tienen
-- organization_id propio).
alter table notifications enable row level security;
alter table notifications force row level security;
create policy own_notifications on notifications
  using (
    user_id in (
      select user_id from memberships where organization_id = app.current_organization_id()
    )
  );

alter table notification_preferences enable row level security;
alter table notification_preferences force row level security;
create policy own_notification_preferences on notification_preferences
  using (
    user_id in (
      select user_id from memberships where organization_id = app.current_organization_id()
    )
  );
