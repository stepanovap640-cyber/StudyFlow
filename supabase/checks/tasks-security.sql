-- Только чтение метаданных. Запустить целиком в Supabase SQL Editor.
-- Результат не содержит пользовательских задач, email, паролей и токенов.
select jsonb_pretty(jsonb_build_object(
  'table_exists', to_regclass('public.tasks') is not null,
  'rls_enabled', coalesce((
    select relrowsecurity from pg_class where oid = to_regclass('public.tasks')
  ), false),
  'force_rls', coalesce((
    select relforcerowsecurity from pg_class where oid = to_regclass('public.tasks')
  ), false),
  'policies', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', policyname,
      'command', cmd,
      'roles', roles,
      'permissive', permissive,
      'using', qual,
      'with_check', with_check
    ) order by policyname)
    from pg_policies
    where schemaname = 'public' and tablename = 'tasks'
  ), '[]'::jsonb),
  'effective_table_privileges', (
    select jsonb_agg(jsonb_build_object(
      'role', role_name,
      'bypasses_rls', (select rolbypassrls from pg_roles where rolname = role_name),
      'is_superuser', (select rolsuper from pg_roles where rolname = role_name),
      'select', has_table_privilege(role_name::name, to_regclass('public.tasks')::oid, 'SELECT'),
      'insert', has_table_privilege(role_name::name, to_regclass('public.tasks')::oid, 'INSERT'),
      'update', has_table_privilege(role_name::name, to_regclass('public.tasks')::oid, 'UPDATE'),
      'delete', has_table_privilege(role_name::name, to_regclass('public.tasks')::oid, 'DELETE')
    ) order by role_name)
    from (values ('anon'), ('authenticated')) as checked_roles(role_name)
  )
)) as security_report;
