-- NEXO: esquema multiusuário inicial.
-- Execute no SQL Editor de um projeto Supabase novo/adequado.
-- Não coloque a service_role key no frontend.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'client' check (role in ('admin','client')),
  status text not null default 'active' check (status in ('active','blocked')),
  access_until timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null default 'Meu espaço',
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2),
  description text,
  created_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_access_until_idx on public.profiles(access_until);
create index if not exists payment_events_client_id_idx on public.payment_events(client_id);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.status = 'active'
      and p.access_until >= now()
  );
$$;

create or replace function public.has_active_access()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'active'
      and p.access_until >= now()
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role, status, access_until)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    'client',
    'active',
    now() + interval '30 days'
  )
  on conflict (id) do nothing;

  insert into public.workspaces (owner_id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'Meu espaço'))
  on conflict (owner_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.payment_events enable row level security;

drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "workspaces_read_own_or_admin" on public.workspaces;
create policy "workspaces_read_own_or_admin"
on public.workspaces for select to authenticated
using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "payment_events_read_own_or_admin" on public.payment_events;
create policy "payment_events_read_own_or_admin"
on public.payment_events for select to authenticated
using (client_id = auth.uid() or public.is_admin());

-- RPC: somente administrador ativo pode renovar clientes.
create or replace function public.admin_renew_client(p_client_id uuid, p_days integer default 30)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  new_expiration timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores ativos podem renovar clientes.';
  end if;
  if p_days is null or p_days < 1 or p_days > 3650 then
    raise exception 'Quantidade de dias inválida.';
  end if;

  update public.profiles
  set access_until = greatest(coalesce(access_until, now()), now()) + make_interval(days => p_days),
      status = 'active'
  where id = p_client_id and role = 'client'
  returning access_until into new_expiration;

  if new_expiration is null then
    raise exception 'Cliente não encontrado.';
  end if;
  return new_expiration;
end;
$$;

create or replace function public.admin_set_client_status(p_client_id uuid, p_status text)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores ativos podem alterar clientes.';
  end if;
  if p_status not in ('active','blocked') then
    raise exception 'Status inválido.';
  end if;

  update public.profiles
  set status = p_status
  where id = p_client_id and role = 'client';

  if not found then
    raise exception 'Cliente não encontrado.';
  end if;
  return p_status;
end;
$$;

revoke all on function public.admin_renew_client(uuid, integer) from public;
revoke all on function public.admin_set_client_status(uuid, text) from public;
grant execute on function public.admin_renew_client(uuid, integer) to authenticated;
grant execute on function public.admin_set_client_status(uuid, text) to authenticated;

-- Storage privado.
insert into storage.buckets (id, name, public)
values ('client-files', 'client-files', false)
on conflict (id) do update set public = false;

drop policy if exists "client_files_select_own_or_admin" on storage.objects;
create policy "client_files_select_own_or_admin"
on storage.objects for select to authenticated
using (
  bucket_id = 'client-files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "client_files_insert_own" on storage.objects;
create policy "client_files_insert_own"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'client-files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "client_files_delete_own" on storage.objects;
create policy "client_files_delete_own"
on storage.objects for delete to authenticated
using (
  bucket_id = 'client-files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- IMPORTANTE: crie o primeiro usuário pelo Auth, depois promova manualmente:
-- update public.profiles
-- set role = 'admin', access_until = now() + interval '10 years', status = 'active'
-- where email = 'SEU_EMAIL';
