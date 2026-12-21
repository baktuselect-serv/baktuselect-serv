-- BAKTUS ÉLECT — migration sécurisée CLIENT + ADMIN
-- Site V22 : aucune table, fonction ou politique du site n'est modifiée.
-- Exécuter dans Supabase > SQL Editor. Cette migration remplace l'ancienne
-- politique qui permettait à tout administrateur de publier directement.

begin;

create extension if not exists pgcrypto;

-- 1. Structure de contenu compatible avec les deux schémas BAKTUS antérieurs.
create table if not exists public.app_admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.app_admin_users
  add column if not exists role text not null default 'admin',
  add column if not exists is_general_admin boolean not null default false,
  add column if not exists is_active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.app_content (
  id uuid primary key default gen_random_uuid(),
  branch text not null,
  content_type text not null default 'annonce',
  title text not null,
  description text not null default '',
  price text,
  image_url text,
  resource_url text,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_content
  add column if not exists content_type text not null default 'annonce',
  add column if not exists description text not null default '',
  add column if not exists price text,
  add column if not exists image_url text,
  add column if not exists resource_url text,
  add column if not exists active boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists status text not null default 'draft',
  add column if not exists submitted_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists rejection_reason text;

-- Normaliser les anciens noms de branches lorsque l'ancien schéma majuscule est présent.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.app_content'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) ilike '%branch%'
        or pg_get_constraintdef(oid) ilike '%status%'
      )
  loop
    execute format('alter table public.app_content drop constraint %I', c.conname);
  end loop;
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='app_content' and column_name='published') then
    execute $q$
      update public.app_content
      set active = coalesce(published,false),
          status = case when coalesce(published,false) then 'published' else 'draft' end
    $q$;
  else
    update public.app_content
       set status = case when active then 'published' else 'draft' end
     where status='draft';
  end if;
  update public.app_content set branch = case
    when lower(branch) like '%academy%' then 'academy'
    when lower(branch) like '%tech%' then 'tech'
    when lower(branch) like '%service%' then 'services'
    when lower(branch) like '%digital%' then 'digital'
    else lower(branch)
  end;
end $$;

alter table public.app_content
  drop constraint if exists baktus_app_content_branch_check;
alter table public.app_content
  drop constraint if exists baktus_app_content_status_check;

alter table public.app_content
  add constraint baktus_app_content_branch_check
  check (branch in ('academy','tech','services','digital'));

alter table public.app_content
  add constraint baktus_app_content_status_check
  check (status in ('draft','pending_approval','published','rejected','archived'));

create index if not exists app_content_branch_status_created_idx
  on public.app_content(branch,status,created_at desc);

-- 2. Compte du Directeur général : Josué Bakoko uniquement.
-- Vérification bloquante si l'un des deux comptes Auth n'existe pas.
do $$
declare v_josue uuid; v_contact uuid;
begin
  select id into v_josue from auth.users where lower(email)='josuebakoko2018@gmail.com';
  select id into v_contact from auth.users where lower(email)='contact.baktuselect.sarlu@gmail.com';
  if v_josue is null then
    raise exception 'Compte Auth introuvable : josuebakoko2018@gmail.com. Créez/confirmez ce compte avant la migration.';
  end if;
  if v_contact is null then
    raise exception 'Compte Auth introuvable : contact.baktuselect.sarlu@gmail.com. Créez/confirmez ce compte avant la migration.';
  end if;

  update public.app_admin_users
     set is_general_admin=false, role='admin', is_active=true, updated_at=now()
   where is_general_admin=true;

  delete from public.app_admin_users
   where lower(email)='contact.baktuselect.sarlu@gmail.com' and user_id<>v_contact;
  delete from public.app_admin_users
   where lower(email)='josuebakoko2018@gmail.com' and user_id<>v_josue;

  insert into public.app_admin_users(user_id,email,role,is_general_admin,is_active,updated_at)
  values (v_contact,'contact.baktuselect.sarlu@gmail.com','admin',false,true,now())
  on conflict (user_id) do update
    set email=excluded.email, role='admin', is_general_admin=false, is_active=true, updated_at=now();

  insert into public.app_admin_users(user_id,email,role,is_general_admin,is_active,updated_at)
  values (v_josue,'josuebakoko2018@gmail.com','directeur_general',true,true,now())
  on conflict (user_id) do update
    set email=excluded.email, role='directeur_general', is_general_admin=true, is_active=true, updated_at=now();
end $$;

-- 3. Fonctions d'autorisation (lecture seulement).
create or replace function public.is_app_admin()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.app_admin_users u
    where u.user_id=auth.uid() and u.is_active=true
  );
$$;

create or replace function public.is_general_app_admin()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.app_admin_users u
    where u.user_id=auth.uid() and u.is_active=true and u.is_general_admin=true
  );
$$;

revoke all on function public.is_app_admin() from public, anon;
revoke all on function public.is_general_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;
grant execute on function public.is_general_app_admin() to authenticated;

-- 4. Journal d'audit indépendant du site V22.
create table if not exists public.app_admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.app_admin_audit enable row level security;

-- 5. RLS : suppression des anciennes politiques permissives de ces tables.
do $$
declare p record;
begin
  for p in select policyname from pg_policies
    where schemaname='public' and tablename='app_content'
  loop execute format('drop policy if exists %I on public.app_content',p.policyname); end loop;
  for p in select policyname from pg_policies
    where schemaname='public' and tablename='app_admin_users'
  loop execute format('drop policy if exists %I on public.app_admin_users',p.policyname); end loop;
  for p in select policyname from pg_policies
    where schemaname='public' and tablename='app_admin_audit'
  loop execute format('drop policy if exists %I on public.app_admin_audit',p.policyname); end loop;
end $$;

alter table public.app_content enable row level security;
alter table public.app_admin_users enable row level security;

create policy "BAKTUS clients read published content"
on public.app_content for select to anon, authenticated
using (status='published' and active=true);

create policy "BAKTUS admins read all app content"
on public.app_content for select to authenticated
using (public.is_app_admin());

create policy "BAKTUS admins read permitted admin accounts"
on public.app_admin_users for select to authenticated
using (user_id=auth.uid() or public.is_general_app_admin());

create policy "BAKTUS general admin read audit"
on public.app_admin_audit for select to authenticated
using (public.is_general_app_admin());

revoke insert, update, delete on public.app_content from anon, authenticated;
revoke insert, update, delete on public.app_admin_users from anon, authenticated;
revoke insert, update, delete on public.app_admin_audit from anon, authenticated;
grant select on public.app_content to anon, authenticated;
grant select on public.app_admin_users to authenticated;
grant select on public.app_admin_audit to authenticated;

-- 6. Soumettre un contenu : un administrateur prépare, mais ne publie jamais directement.
create or replace function public.submit_app_content(
  p_id text, p_branch text, p_content_type text, p_title text,
  p_description text, p_price text, p_image_url text, p_resource_url text
) returns text
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare v_id text;
begin
  if not public.is_app_admin() then raise exception 'Accès administrateur requis.'; end if;
  if p_branch not in ('academy','tech','services','digital') then raise exception 'Branche invalide.'; end if;
  if nullif(trim(p_title),'') is null then raise exception 'Le titre est obligatoire.'; end if;

  if p_id is null or trim(p_id)='' then
    insert into public.app_content
      (branch,content_type,title,description,price,image_url,resource_url,active,status,submitted_by,approved_by,approved_at,rejection_reason,created_at,updated_at)
    values
      (p_branch,coalesce(nullif(p_content_type,''),'annonce'),trim(p_title),coalesce(p_description,''),nullif(p_price,''),nullif(p_image_url,''),nullif(p_resource_url,''),false,'pending_approval',auth.uid(),null,null,null,now(),now())
    returning id::text into v_id;
  else
    update public.app_content
       set branch=p_branch, content_type=coalesce(nullif(p_content_type,''),'annonce'),
           title=trim(p_title), description=coalesce(p_description,''),
           price=nullif(p_price,''), image_url=nullif(p_image_url,''),
           resource_url=nullif(p_resource_url,''), active=false,
           status='pending_approval', submitted_by=case when public.is_general_app_admin() then submitted_by else auth.uid() end,
           approved_by=null, approved_at=null, rejection_reason=null, updated_at=now()
     where id::text=p_id
       and (public.is_general_app_admin() or (submitted_by=auth.uid() and status<>'published'));
    if not found then raise exception 'Modification refusée : contenu publié ou appartenant à un autre administrateur.'; end if;
    v_id:=p_id;
  end if;

  insert into public.app_admin_audit(actor_id,action,target_type,target_id,details)
  values(auth.uid(),'submit_content','app_content',v_id,jsonb_build_object('branch',p_branch,'title',trim(p_title)));
  return v_id;
end $$;

create or replace function public.approve_app_content(p_id text)
returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_general_app_admin() then raise exception 'Seul le Directeur général peut approuver.'; end if;
  update public.app_content set status='published',active=true,approved_by=auth.uid(),approved_at=now(),rejection_reason=null,updated_at=now()
   where id::text=p_id and status='pending_approval';
  if not found then raise exception 'Contenu en attente introuvable.'; end if;
  insert into public.app_admin_audit(actor_id,action,target_type,target_id)
  values(auth.uid(),'approve_content','app_content',p_id);
  return true;
end $$;

create or replace function public.reject_app_content(p_id text,p_reason text)
returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_general_app_admin() then raise exception 'Seul le Directeur général peut rejeter.'; end if;
  update public.app_content set status='rejected',active=false,rejection_reason=nullif(trim(p_reason),''),approved_by=auth.uid(),approved_at=now(),updated_at=now()
   where id::text=p_id and status='pending_approval';
  if not found then raise exception 'Contenu en attente introuvable.'; end if;
  insert into public.app_admin_audit(actor_id,action,target_type,target_id,details)
  values(auth.uid(),'reject_content','app_content',p_id,jsonb_build_object('reason',p_reason));
  return true;
end $$;

create or replace function public.archive_app_content(p_id text)
returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_app_admin() then raise exception 'Accès administrateur requis.'; end if;
  update public.app_content set status='archived',active=false,updated_at=now()
   where id::text=p_id and (
     public.is_general_app_admin()
     or (submitted_by=auth.uid() and status<>'published')
   );
  if not found then raise exception 'Archivage refusé : contenu publié ou appartenant à un autre administrateur.'; end if;
  insert into public.app_admin_audit(actor_id,action,target_type,target_id)
  values(auth.uid(),'archive_content','app_content',p_id);
  return true;
end $$;

-- 7. Gestion des administrateurs : seuls les comptes Auth déjà créés peuvent être ajoutés.
create or replace function public.add_app_admin_by_email(p_email text)
returns boolean language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare v_id uuid; v_email text;
begin
  if not public.is_general_app_admin() then raise exception 'Action réservée au Directeur général.'; end if;
  v_email:=lower(trim(p_email));
  select id into v_id from auth.users where lower(email)=v_email;
  if v_id is null then raise exception 'Compte non trouvé dans Supabase Authentication. Créez d’abord son compte Auth.'; end if;
  if v_email='josuebakoko2018@gmail.com' then raise exception 'Le compte Directeur général est déjà protégé.'; end if;
  insert into public.app_admin_users(user_id,email,role,is_general_admin,is_active,updated_at)
  values(v_id,v_email,'admin',false,true,now())
  on conflict(user_id) do update set email=excluded.email,role='admin',is_general_admin=false,is_active=true,updated_at=now();
  insert into public.app_admin_audit(actor_id,action,target_type,target_id,details)
  values(auth.uid(),'add_admin','app_admin_users',v_id::text,jsonb_build_object('email',v_email));
  return true;
end $$;

create or replace function public.set_app_admin_active(p_user_id uuid,p_active boolean)
returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_general_app_admin() then raise exception 'Action réservée au Directeur général.'; end if;
  update public.app_admin_users set is_active=p_active,updated_at=now()
   where user_id=p_user_id and is_general_admin=false;
  if not found then raise exception 'Compte introuvable ou protégé.'; end if;
  insert into public.app_admin_audit(actor_id,action,target_type,target_id,details)
  values(auth.uid(),case when p_active then 'reactivate_admin' else 'suspend_admin' end,'app_admin_users',p_user_id::text,jsonb_build_object('is_active',p_active));
  return true;
end $$;

create or replace function public.remove_app_admin(p_user_id uuid)
returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_general_app_admin() then raise exception 'Action réservée au Directeur général.'; end if;
  if exists(select 1 from public.app_admin_users where user_id=p_user_id and is_general_admin=true) then
    raise exception 'Le compte Directeur général ne peut pas être retiré.';
  end if;
  delete from public.app_admin_users where user_id=p_user_id;
  if not found then raise exception 'Compte administrateur introuvable.'; end if;
  insert into public.app_admin_audit(actor_id,action,target_type,target_id)
  values(auth.uid(),'remove_admin_access','app_admin_users',p_user_id::text);
  return true;
end $$;

revoke all on function public.submit_app_content(text,text,text,text,text,text,text,text) from public, anon;
revoke all on function public.approve_app_content(text) from public, anon;
revoke all on function public.reject_app_content(text,text) from public, anon;
revoke all on function public.archive_app_content(text) from public, anon;
revoke all on function public.add_app_admin_by_email(text) from public, anon;
revoke all on function public.set_app_admin_active(uuid,boolean) from public, anon;
revoke all on function public.remove_app_admin(uuid) from public, anon;

grant execute on function public.submit_app_content(text,text,text,text,text,text,text,text) to authenticated;
grant execute on function public.approve_app_content(text) to authenticated;
grant execute on function public.reject_app_content(text,text) to authenticated;
grant execute on function public.archive_app_content(text) to authenticated;
grant execute on function public.add_app_admin_by_email(text) to authenticated;
grant execute on function public.set_app_admin_active(uuid,boolean) to authenticated;
grant execute on function public.remove_app_admin(uuid) to authenticated;

-- 8. Photos de profil : dossier personnel de chaque client.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "BAKTUS avatars public read" on storage.objects;
drop policy if exists "BAKTUS users upload own avatar" on storage.objects;
drop policy if exists "BAKTUS users update own avatar" on storage.objects;
drop policy if exists "BAKTUS users delete own avatar" on storage.objects;

create policy "BAKTUS avatars public read" on storage.objects for select using(bucket_id='avatars');
create policy "BAKTUS users upload own avatar" on storage.objects for insert to authenticated
with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "BAKTUS users update own avatar" on storage.objects for update to authenticated
using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text)
with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "BAKTUS users delete own avatar" on storage.objects for delete to authenticated
using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);

notify pgrst,'reload schema';
commit;
