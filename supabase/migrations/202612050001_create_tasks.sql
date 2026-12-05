-- Уже выполнено пользователем через Supabase SQL Editor.
-- На новом проекте выполнить один раз, до подключения приложения.
begin;

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  subject text not null check (length(trim(subject)) > 0),
  deadline date not null,
  deadline_time time without time zone not null default '23:59'
    check (
      deadline_time < time '24:00'
      and extract(second from deadline_time) = 0
    ),
  duration_days integer not null default 1
    check (duration_days between 1 and 365),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create index tasks_user_id_idx on public.tasks(user_id);
alter table public.tasks enable row level security;
revoke all on table public.tasks from anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;

create policy "Read own tasks"
  on public.tasks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Create own tasks"
  on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Update own tasks"
  on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Delete own tasks"
  on public.tasks for delete to authenticated
  using ((select auth.uid()) = user_id);

commit;
