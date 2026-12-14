-- Permisos del rol de aplicación (`app_user`). El rol lo crea
-- scripts/db/bootstrap.ts con el usuario/contraseña de DATABASE_URL.
-- Sin BYPASSRLS y sin ser dueño de las tablas, para que RLS aplique de verdad.
grant usage on schema public to app_user;
grant usage on schema app to app_user;
grant execute on all functions in schema app to app_user;
grant select, insert, update, delete on all tables in schema public to app_user;
grant usage, select on all sequences in schema public to app_user;

-- Tablas creadas por migraciones futuras (las corre el rol owner) heredan los
-- permisos solas; sin esto, cada tabla nueva requeriría un GRANT manual.
alter default privileges in schema public
  grant select, insert, update, delete on tables to app_user;
alter default privileges in schema public
  grant usage, select on sequences to app_user;
