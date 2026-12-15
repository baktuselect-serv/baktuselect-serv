-- BAKTUS APPLICATIONS : rôle Admin distinct de public.admin_users (site V22).
-- Exécuter dans Supabase SQL Editor. Créer ensuite le compte Admin application dans Auth,
-- puis ajouter son UUID dans app_admin_users.
create table if not exists public.app_admin_users (
 user_id uuid primary key references auth.users(id) on delete cascade,
 email text not null,
 created_at timestamptz not null default now()
);
alter table public.app_admin_users enable row level security;
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.app_admin_users where user_id=auth.uid()); $$;
revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to authenticated;
create policy "app admins read own app admin record" on public.app_admin_users for select to authenticated using (user_id=auth.uid());
-- Après création du compte dans Authentication > Users, remplacer UUID et email ci-dessous :
-- insert into public.app_admin_users(user_id,email) values ('UUID-AUTH-ADMIN','admin@example.com');
