-- BAKTUS ÉLECT — amélioration additive CLIENT + ADMIN
-- Ne modifie pas les tables ni les accès du site V22.
-- À exécuter une seule fois dans Supabase > SQL Editor.

-- 1) Profils clients : bucket public en lecture, écriture limitée au dossier de l'utilisateur.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "BAKTUS avatars public read" on storage.objects;
create policy "BAKTUS avatars public read" on storage.objects
for select using (bucket_id = 'avatars');

drop policy if exists "BAKTUS users upload own avatar" on storage.objects;
create policy "BAKTUS users upload own avatar" on storage.objects
for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "BAKTUS users update own avatar" on storage.objects;
create policy "BAKTUS users update own avatar" on storage.objects
for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "BAKTUS users delete own avatar" on storage.objects;
create policy "BAKTUS users delete own avatar" on storage.objects
for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2) Administration de l'application : indépendante de public.admin_users (site V22).
alter table public.app_admin_users
  add column if not exists role text not null default 'admin',
  add column if not exists is_general_admin boolean not null default false,
  add column if not exists is_active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.app_admin_users u
    where u.user_id = auth.uid() and u.is_active = true
  );
$$;

create or replace function public.is_general_app_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.app_admin_users u
    where u.user_id = auth.uid() and u.is_active = true and u.is_general_admin = true
  );
$$;

revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to authenticated;
revoke all on function public.is_general_app_admin() from public;
grant execute on function public.is_general_app_admin() to authenticated;

-- Un administrateur actif peut lire son propre enregistrement. Le directeur général
-- peut consulter et gérer les autres administrateurs.
drop policy if exists "app admins read own app admin record" on public.app_admin_users;
drop policy if exists "BAKTUS admins read permitted admin records" on public.app_admin_users;
create policy "BAKTUS admins read permitted admin records" on public.app_admin_users
for select to authenticated
using (user_id = auth.uid() or public.is_general_app_admin());

drop policy if exists "BAKTUS general admin manages app admins" on public.app_admin_users;
create policy "BAKTUS general admin manages app admins" on public.app_admin_users
for update to authenticated
using (public.is_general_app_admin())
with check (public.is_general_app_admin());

-- Les fiches actives sont visibles aux clients. L'écriture reste réservée aux admins actifs.
drop policy if exists "app admins manage app content" on public.app_content;
drop policy if exists "BAKTUS clients read published app content" on public.app_content;
create policy "BAKTUS clients read published app content" on public.app_content
for select to anon, authenticated using (active = true);
create policy "app admins manage app content" on public.app_content
for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
grant select on public.app_content to anon, authenticated;
grant insert, update, delete on public.app_content to authenticated;

notify pgrst, 'reload schema';

-- 3) IMPORTANT : après exécution, promouvoir le compte du directeur général de l'APP.
-- Remplacer l'UUID par celui du compte ADMIN DE L'APPLICATION (pas celui du site V22) :
-- update public.app_admin_users set is_general_admin = true, role = 'directeur_general', is_active = true
-- where user_id = 'UUID_DU_DIRECTEUR_GENERAL_APP';
--
-- Pour ajouter un administrateur secondaire, créer son compte dans Authentication > Users,
-- puis : insert into public.app_admin_users(user_id,email,role,is_general_admin,is_active)
-- values ('UUID_ADMIN','email@exemple.com','admin',false,true);
--
-- Le directeur général peut suspendre un compte admin depuis l'interface. Les politiques RLS
-- refusent immédiatement ses accès aux données. L'application contrôle aussi régulièrement
-- l'état du compte et ferme l'interface de gestion si le compte est suspendu. Cela invalide
-- l'accès à l'application, mais ne prétend pas supprimer le jeton Auth Supabase lui-même.
