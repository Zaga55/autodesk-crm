-- AutoDesk CRM: run this entire file in Supabase SQL Editor.
-- Auth users are stored in auth.users; profiles contains public profile data.

create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('admin', 'user');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.request_status as enum ('new', 'in_progress', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Пользователь',
  phone text,
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  price_from integer check (price_from is null or price_from >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  car_model text not null check (char_length(car_model) between 2 and 120),
  service_id uuid references public.services(id) on delete set null,
  description text check (description is null or char_length(description) <= 2000),
  status public.request_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists requests_user_id_idx on public.requests(user_id);
create index if not exists requests_created_at_idx on public.requests(created_at desc);
create index if not exists requests_status_idx on public.requests(status);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$ begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'Пользователь'), nullif(new.raw_user_meta_data->>'phone', ''))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
drop trigger if exists requests_updated_at on public.requests;
create trigger requests_updated_at before update on public.requests for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.requests enable row level security;

drop policy if exists "Users can read own profile; admins read all" on public.profiles;
create policy "Users can read own profile; admins read all" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
-- Profile changes are intentionally not exposed to regular users from the client.

drop policy if exists "Authenticated users can view active services" on public.services;
create policy "Authenticated users can view active services" on public.services for select to authenticated using (active = true or public.is_admin());
drop policy if exists "Admins manage services" on public.services;
create policy "Admins manage services" on public.services for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users view own requests; admins view all" on public.requests;
create policy "Users view own requests; admins view all" on public.requests for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Users create own requests" on public.requests;
create policy "Users create own requests" on public.requests for insert to authenticated with check (user_id = auth.uid() and status = 'new');
drop policy if exists "Admins update requests" on public.requests;
create policy "Admins update requests" on public.requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins delete requests" on public.requests;
create policy "Admins delete requests" on public.requests for delete to authenticated using (public.is_admin());

insert into public.services (name, description, price_from) values
 ('Русификация мультимедиа', 'Перевод интерфейса и настройка мультимедийной системы', null),
 ('Установка навигации', 'Установка и настройка навигационных приложений', null),
 ('Диагностика', 'Первичная диагностика автомобиля и программных систем', null)
on conflict (name) do nothing;

-- IMPORTANT: create your first account through the app, then promote it manually:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');
-- Never expose the Supabase service_role key in frontend code.
