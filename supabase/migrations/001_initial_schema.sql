-- NEXO: esquema inicial multiusuário.
-- Execute no SQL Editor do Supabase antes de publicar o frontend.

create extension if not exists pgcrypto;

-- Perfil de cada conta. O papel admin nunca deve ser definido pelo navegador.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  role text not null default 'client' check (role in ('admin', 'client')),
  status text not null default 'active' check (status in ('active', 'blocked')),
  access_until timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Um workspace por cliente. A pasta de arquivos usa o UUID do proprietário no Storage.
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null default 'Meu espaço',
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  registered_by uuid references public.profiles(id),
  amount numeric(12,2),
  notes text,
  days_added integer not null default 30,
  created_at timestamptz not null default now()
);

-- Função de autorização usada pelas políticas RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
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
    select 1 from public.profiles
    where id = auth.uid()
      and status = 'active'
      and access_until >= now()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.has_active_access() from public;
grant execute on function public.has_active_access() to authenticated;

-- Ao criar um usuário pelo Auth, cria seu perfil e workspace isolado.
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
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    'client',
    'active',
    now() + interval '30 days'
  )
  on conflict (id) do nothing;

  insert into public.workspaces (owner_id, name)
  values (new.id, 'Meu espaço')
  on conflict (owner_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_nexo on auth.users;
create trigger on_auth_user_created_nexo
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- RLS: cada cliente só lê seu próprio perfil/workspace; admin pode gerenciar.
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.payment_events enable row level security;

drop policy if exists "profile own or admin select" on public.profiles;
create policy "profile own or admin select" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "admin update profiles" on public.profiles;
create policy "admin update profiles" on public.profiles
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "workspace owner or admin select" on public.workspaces;
create policy "workspace owner or admin select" on public.workspaces
for select to authenticated
using ((owner_id = auth.uid() and public.has_active_access()) or public.is_admin());

drop policy if exists "workspace admin manage" on public.workspaces;
create policy "workspace admin manage" on public.workspaces
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "payment client or admin read" on public.payment_events;
create policy "payment client or admin read" on public.payment_events
for select to authenticated
using (client_id = auth.uid() or public.is_admin());

drop policy if exists "admin insert payment" on public.payment_events;
create policy "admin insert payment" on public.payment_events
for insert to authenticated
with check (public.is_admin());

-- RPC para renovar o cliente. A validação ocorre no banco, não no JavaScript.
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
    raise exception 'Apenas administradores podem renovar clientes.';
  end if;
  if p_days < 1 or p_days > 365 then
    raise exception 'Quantidade de dias inválida.';
  end if;

  update public.profiles
  set access_until = greatest(access_until, now()) + make_interval(days => p_days),
      status = 'active',
      updated_at = now()
  where id = p_client_id and role = 'client'
  returning access_until into new_expiration;

  if new_expiration is null then
    raise exception 'Cliente não encontrado.';
  end if;

  insert into public.payment_events (client_id, registered_by, days_added, notes)
  values (p_client_id, auth.uid(), p_days, 'Renovação registrada pelo painel administrativo');

  return new_expiration;
end;
$$;

create or replace function public.admin_set_client_status(p_client_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem alterar status.';
  end if;
  if p_status not in ('active', 'blocked') then
    raise exception 'Status inválido.';
  end if;
  update public.profiles
  set status = p_status, updated_at = now()
  where id = p_client_id and role = 'client';
  if not found then raise exception 'Cliente não encontrado.'; end if;
end;
$$;

revoke all on function public.admin_renew_client(uuid, integer) from public;
grant execute on function public.admin_renew_client(uuid, integer) to authenticated;
revoke all on function public.admin_set_client_status(uuid, text) from public;
grant execute on function public.admin_set_client_status(uuid, text) to authenticated;

-- Storage privado: bucket e políticas para a pasta identificada pelo UUID do usuário.
insert into storage.buckets (id, name, public)
values ('client-files', 'client-files', false)
on conflict (id) do nothing;

drop policy if exists "client reads own files" on storage.objects;
create policy "client reads own files" on storage.objects
for select to authenticated
using (
  bucket_id = 'client-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text and public.has_active_access()
    or public.is_admin()
  )
);

drop policy if exists "client uploads own files" on storage.objects;
create policy "client uploads own files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'client-files'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.has_active_access()
);

drop policy if exists "client deletes own files" on storage.objects;
create policy "client deletes own files" on storage.objects
for delete to authenticated
using (
  bucket_id = 'client-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text and public.has_active_access()
    or public.is_admin()
  )
);

-- Bloqueio periódico do status. Mesmo antes desta rotina rodar, RLS já nega
-- dados quando access_until < now(). Supabase oferece pg_cron; habilite se necessário.
create extension if not exists pg_cron with schema extensions;
select cron.schedule(
  'nexo-block-expired-clients',
  '*/15 * * * *',
  $job$
    update public.profiles
    set status = 'blocked', updated_at = now()
    where role = 'client' and status = 'active' and access_until < now();
  $job$
);
