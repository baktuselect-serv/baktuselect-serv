-- BAKTUS ÉLECT — Journal détaillé des connexions et opérations ADMIN
-- Migration additive : ne modifie pas les tables du site V22 et ne supprime aucune donnée.

alter table public.app_admin_audit
  add column if not exists actor_email text;

-- Renseigne automatiquement l'adresse e-mail pour les anciens RPC d'audit.
create or replace function public.baktus_fill_audit_actor_email()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if new.actor_id is not null and (new.actor_email is null or trim(new.actor_email) = '') then
    select lower(email) into new.actor_email from auth.users where id = new.actor_id;
  end if;
  return new;
end;
$$;

drop trigger if exists baktus_audit_actor_email on public.app_admin_audit;
create trigger baktus_audit_actor_email
before insert on public.app_admin_audit
for each row execute function public.baktus_fill_audit_actor_email();

-- Connexion / déconnexion : appelée uniquement par un administrateur authentifié.
create or replace function public.record_app_admin_event(p_action text, p_details jsonb default '{}'::jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare v_email text;
begin
  if not public.is_app_admin() then
    raise exception 'Accès administrateur requis pour enregistrer cet événement.';
  end if;
  if p_action not in ('login_success','logout') then
    raise exception 'Type d’événement non autorisé.';
  end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  insert into public.app_admin_audit(actor_id, actor_email, action, target_type, target_id, details, created_at)
  values(auth.uid(), v_email, p_action, 'admin_session', auth.uid()::text,
         coalesce(p_details,'{}'::jsonb), now());
  return true;
end;
$$;
revoke all on function public.record_app_admin_event(text,jsonb) from public, anon;
grant execute on function public.record_app_admin_event(text,jsonb) to authenticated;

-- Capture automatiquement chaque création, modification ou suppression de contenu,
-- avec l'état avant/après, l'auteur, l'adresse et l'heure serveur.
create or replace function public.baktus_audit_app_content_change()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_email text;
  v_old jsonb;
  v_new jsonb;
  v_action text;
  v_id text;
begin
  if v_actor is not null then
    select lower(email) into v_email from auth.users where id = v_actor;
  end if;
  if tg_op = 'INSERT' then
    v_action := 'content_created';
    v_new := to_jsonb(new);
    v_id := new.id::text;
  elsif tg_op = 'UPDATE' then
    v_action := 'content_modified';
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_id := new.id::text;
  else
    v_action := 'content_deleted';
    v_old := to_jsonb(old);
    v_id := old.id::text;
  end if;
  insert into public.app_admin_audit(actor_id,actor_email,action,target_type,target_id,details,created_at)
  values(v_actor,v_email,v_action,'app_content',v_id,
    jsonb_build_object('operation',tg_op,'before',v_old,'after',v_new),now());
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists baktus_audit_content_changes on public.app_content;
create trigger baktus_audit_content_changes
after insert or update or delete on public.app_content
for each row execute function public.baktus_audit_app_content_change();

-- Seul le Directeur général peut consulter le journal (politique RLS déjà créée par la migration principale).
-- La table reste non modifiable directement par les clients et administrateurs secondaires.
revoke insert, update, delete on public.app_admin_audit from anon, authenticated;
grant select on public.app_admin_audit to authenticated;
