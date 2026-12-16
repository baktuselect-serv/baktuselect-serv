-- BAKTUS ÉLECT — configuration Supabase de l’application ADMIN indépendante
-- À exécuter dans Supabase > SQL Editor > New query > Run.
-- Cette configuration est séparée de public.admin_users (administration du site V22).
-- Elle ne modifie pas les tables ni les accès du site internet.

create table if not exists public.app_admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.app_admin_users enable row level security;

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to authenticated;

drop policy if exists "app admins read own app admin record" on public.app_admin_users;
create policy "app admins read own app admin record"
on public.app_admin_users
for select to authenticated
using (user_id = auth.uid());

create table if not exists public.app_content (
  id uuid primary key default gen_random_uuid(),
  branch text not null check (branch in ('academy','tech','services','digital')),
  content_type text not null default 'annonce',
  title text not null,
  description text not null default '',
  price text,
  image_url text,
  resource_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists app_content_branch_created_idx
on public.app_content(branch, created_at desc);

alter table public.app_content enable row level security;

drop policy if exists "app admins manage app content" on public.app_content;
create policy "app admins manage app content"
on public.app_content
for all to authenticated
using (public.is_app_admin())
with check (public.is_app_admin());

grant select, insert, update on public.app_content to authenticated;

-- IMPORTANT : après avoir créé l’utilisateur dans Authentication > Users,
-- copiez son UUID et exécutez la commande ci-dessous en remplaçant les deux valeurs.
-- N'utilisez PAS le compte administrateur du site si vous souhaitez garder les accès séparés.
-- insert into public.app_admin_users (user_id, email)
-- values ('UUID_DE_L_ADMIN_APP', 'contact.baktuselect.sarlu@gmail.com')
-- on conflict (user_id) do update set email = excluded.email;

notify pgrst, 'reload schema';
