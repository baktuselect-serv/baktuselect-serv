-- BAKTUS ÉLECT SARLU — MIGRATION ADDITIVE CLIENT / CATALOGUES
-- À examiner puis exécuter dans Supabase SQL Editor après sauvegarde.
-- Ce script n'efface aucune table ni aucune ligne existante.
-- Ne jamais exposer une clé service_role dans les applications web.

create extension if not exists pgcrypto;

-- Link existing quote / inspection records to authenticated customers.
alter table public.quotes add column if not exists customer_id uuid references auth.users(id) on delete set null;
alter table public.quotes add column if not exists attachments text[] not null default '{}';
alter table public.quotes add column if not exists project_location text;
alter table public.quotes add column if not exists requested_date date;
alter table public.inspections add column if not exists customer_id uuid references auth.users(id) on delete set null;
alter table public.inspections add column if not exists attachments text[] not null default '{}';

drop policy if exists "public insert quotes" on public.quotes;
drop policy if exists "customers create own quotes" on public.quotes;
create policy "customers create own quotes" on public.quotes for insert to authenticated
with check (customer_id=auth.uid());
drop policy if exists "customers read own quotes" on public.quotes;
create policy "customers read own quotes" on public.quotes for select to authenticated
using (customer_id = auth.uid() or public.is_admin());
drop policy if exists "public insert inspections" on public.inspections;
drop policy if exists "customers create own inspections" on public.inspections;
create policy "customers create own inspections" on public.inspections for insert to authenticated
with check (customer_id=auth.uid());
drop policy if exists "customers read own inspections" on public.inspections;
create policy "customers read own inspections" on public.inspections for select to authenticated
using (customer_id = auth.uid() or public.is_admin());

-- Customer profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "customers read own profile" on public.profiles;
create policy "customers read own profile" on public.profiles for select to authenticated using (id=auth.uid() or public.is_admin());
drop policy if exists "customers create own profile" on public.profiles;
create policy "customers create own profile" on public.profiles for insert to authenticated with check (id=auth.uid() or public.is_admin());
drop policy if exists "customers update own profile" on public.profiles;
create policy "customers update own profile" on public.profiles for update to authenticated using (id=auth.uid() or public.is_admin()) with check (id=auth.uid() or public.is_admin());

-- Academy catalogue and trainer applications
create table if not exists public.trainers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  expertise text,
  biography text,
  application_status text not null default 'pending',
  created_at timestamptz not null default now()
);
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  program text,
  trainer_id uuid references public.trainers(id) on delete set null,
  duration text,
  price numeric(12,2) not null default 0,
  is_free boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.trainers enable row level security;
alter table public.courses enable row level security;
drop policy if exists "public read published courses" on public.courses;
create policy "public read published courses" on public.courses for select using (published=true or public.is_admin());
drop policy if exists "users submit trainer applications" on public.trainers;
create policy "users submit trainer applications" on public.trainers for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "trainers read own applications" on public.trainers;
create policy "trainers read own applications" on public.trainers for select to authenticated using (user_id=auth.uid() or public.is_admin());
drop policy if exists "admins manage courses" on public.courses;
create policy "admins manage courses" on public.courses for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage trainers" on public.trainers;
create policy "admins manage trainers" on public.trainers for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Physical and digital product catalogues
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text,
  image_url text,
  price numeric(12,2) not null default 0,
  stock_quantity integer not null default 0,
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.digital_products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  file_path text,
  price numeric(12,2) not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.products enable row level security;
alter table public.digital_products enable row level security;
drop policy if exists "public read available products" on public.products;
create policy "public read available products" on public.products for select using (available=true or public.is_admin());
drop policy if exists "public read published digital products" on public.digital_products;
create policy "public read published digital products" on public.digital_products for select using (published=true or public.is_admin());
drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage digital products" on public.digital_products;
create policy "admins manage digital products" on public.digital_products for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Orders and payments: order rows belong to their customer. Payment confirmation must be server-side.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  order_type text not null check (order_type in ('physical','digital','course')),
  status text not null default 'pending',
  total_amount numeric(12,2) not null default 0,
  currency text not null default 'USD',
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text,
  provider_reference text,
  amount numeric(12,2) not null,
  currency text not null default 'USD',
  status text not null default 'pending',
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.orders enable row level security;
alter table public.payments enable row level security;
drop policy if exists "customers create own orders" on public.orders;
create policy "customers create own orders" on public.orders for insert to authenticated with check (customer_id=auth.uid());
drop policy if exists "customers read own orders" on public.orders;
create policy "customers read own orders" on public.orders for select to authenticated using (customer_id=auth.uid() or public.is_admin());
drop policy if exists "admins manage orders" on public.orders;
create policy "admins manage orders" on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "customers read own payments" on public.payments;
create policy "customers read own payments" on public.payments for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or public.is_admin())));
drop policy if exists "admins manage payments" on public.payments;
create policy "admins manage payments" on public.payments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Personal notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
drop policy if exists "customers read own notifications" on public.notifications;
create policy "customers read own notifications" on public.notifications for select to authenticated using (user_id=auth.uid() or public.is_admin());
drop policy if exists "admins manage notifications" on public.notifications;
create policy "admins manage notifications" on public.notifications for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Private client attachments. Paths must begin with the authenticated user's UUID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('client-attachments','client-attachments',false,12582912,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
drop policy if exists "customers upload own attachments" on storage.objects;
create policy "customers upload own attachments" on storage.objects for insert to authenticated
with check (bucket_id='client-attachments' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "customers read own attachments" on storage.objects;
create policy "customers read own attachments" on storage.objects for select to authenticated
using (bucket_id='client-attachments' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
drop policy if exists "admins manage client attachments" on storage.objects;
create policy "admins manage client attachments" on storage.objects for all to authenticated
using (bucket_id='client-attachments' and public.is_admin()) with check (bucket_id='client-attachments' and public.is_admin());

-- Note: payment provider callbacks / Edge Functions must confirm payments. Never let a browser mark an order paid.

-- Ensure the six official service labels exist without deleting or rewriting legacy rows.
insert into public.services(title,description,display_order,active)
select v.title,v.description,v.sort_order,true
from (values
 ('Électricité industrielle et bâtiment','Installations électriques de bâtiments et sites industriels, câblage, éclairage, tableaux électriques, protections, mise à la terre, essais et mise en service.',1),
 ('Système solaire','Solutions photovoltaïques, panneaux, structures, batteries, onduleurs, raccordements, mise en service et maintenance.',2),
 ('Climatisation','Installation des unités, liaisons frigorifiques, raccordements électriques, mise en service, entretien et maintenance.',3),
 ('Système de sécurité et vidéosurveillance','Vidéosurveillance CCTV/IP, enregistrement, supervision et contrôle d’accès.',4),
 ('Installation téléphone','Installation de téléphonie IP/VoIP, postes, extensions, central IP/PBX, câblage et maintenance.',5),
 ('Maintenance technique','Inspection qualité, maintenance préventive et corrective, recherche de défauts, réparation, essais et remise en service.',6)
) as v(title,description,sort_order)
where not exists(select 1 from public.services s where lower(trim(s.title))=lower(trim(v.title)));
