-- Veltro database schema for a BRAND-NEW Supabase project.
--
-- Do NOT run this on the existing production database. It is the full baseline
-- for a fresh project; existing installations should run the incremental files:
-- payments.sql, protect-plan.sql, and invoices.sql.
--
-- Run this once in the Supabase SQL Editor. It creates the tables, indexes,
-- RLS policies, invoice triggers, profile-creation trigger, and the idempotent
-- Paystack upgrade function.

-- ==================== PROFILES ====================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  business_name text,
  avatar_url text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  plan_expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- RLS alone would let a user set their own plan. Only harmless columns are
-- writable by signed-in users; the service role keeps full access.
revoke update on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, business_name, avatar_url) on public.profiles to authenticated;
grant update on public.profiles to service_role;

-- Create a profile whenever a user signs up, using the name from signup metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ==================== CLIENTS ====================

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  company text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

create index if not exists clients_user_id_idx on public.clients (user_id);
alter table public.clients enable row level security;

drop policy if exists "Users can view own clients" on public.clients;
create policy "Users can view own clients"
  on public.clients for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own clients" on public.clients;
create policy "Users can insert own clients"
  on public.clients for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own clients" on public.clients;
create policy "Users can update own clients"
  on public.clients for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own clients" on public.clients;
create policy "Users can delete own clients"
  on public.clients for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.clients to authenticated;

-- ==================== PROJECTS ====================

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  title text not null,
  description text,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  budget numeric(14, 2) not null default 0,
  deadline date,
  created_at timestamptz not null default now()
);

create index if not exists projects_user_id_idx on public.projects (user_id);
alter table public.projects enable row level security;

drop policy if exists "Users can view own projects" on public.projects;
create policy "Users can view own projects"
  on public.projects for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own projects" on public.projects;
create policy "Users can insert own projects"
  on public.projects for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own projects" on public.projects;
create policy "Users can update own projects"
  on public.projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own projects" on public.projects;
create policy "Users can delete own projects"
  on public.projects for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.projects to authenticated;

-- ==================== INVOICES ====================

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  invoice_number text,
  amount numeric(14, 2) not null check (amount > 0),
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'paid', 'overdue')),
  due_date date,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists invoices_user_id_idx on public.invoices (user_id);
create unique index if not exists invoices_user_number_key
  on public.invoices (user_id, invoice_number);

alter table public.invoices enable row level security;

drop policy if exists "Users can view own invoices" on public.invoices;
create policy "Users can view own invoices"
  on public.invoices for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own invoices" on public.invoices;
create policy "Users can insert own invoices"
  on public.invoices for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own invoices" on public.invoices;
create policy "Users can update own invoices"
  on public.invoices for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own invoices" on public.invoices;
create policy "Users can delete own invoices"
  on public.invoices for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.invoices to authenticated;

-- Allocate the next invoice number for the user. Existing numbers never change.
create or replace function public.set_invoice_number()
returns trigger
language plpgsql
as $$
declare
  v_next integer;
begin
  if new.invoice_number is null or new.invoice_number = '' then
    select coalesce(
      max(nullif(regexp_replace(invoice_number, '\D', '', 'g'), '')::integer),
      0
    ) + 1
    into v_next
    from public.invoices
    where user_id = new.user_id;

    new.invoice_number := 'INV-' || lpad(v_next::text, 3, '0');
  end if;

  return new;
end;
$$;

drop trigger if exists set_invoice_number on public.invoices;
create trigger set_invoice_number
before insert on public.invoices
for each row execute function public.set_invoice_number();

-- Record when an invoice becomes paid, and clear it if it stops being paid.
create or replace function public.set_invoice_paid_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'paid' then
    if tg_op = 'INSERT' then
      new.paid_at := coalesce(new.paid_at, now());
    elsif old.status is distinct from 'paid' then
      new.paid_at := coalesce(new.paid_at, now());
    end if;
  else
    new.paid_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists set_invoice_paid_at on public.invoices;
create trigger set_invoice_paid_at
before insert or update of status on public.invoices
for each row execute function public.set_invoice_paid_at();

-- ==================== PAYMENTS ====================

create table if not exists public.payments (
  reference text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null,
  currency text not null,
  plan text not null default 'pro',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments (user_id);
alter table public.payments enable row level security;

-- Service role only: no RLS policies are created for normal users.
revoke all on public.payments from public, anon, authenticated;
grant select, insert, update on public.payments to service_role;

-- Idempotent Pro upgrade: a repeated Paystack reference returns false and does
-- not add another 30 days.
create or replace function public.apply_pro_payment(
  p_reference text,
  p_user_id uuid,
  p_amount integer,
  p_currency text,
  p_days integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted boolean;
begin
  insert into public.payments (reference, user_id, amount, currency, paid_at)
  values (p_reference, p_user_id, p_amount, p_currency, now())
  on conflict (reference) do nothing
  returning true into v_inserted;

  if not coalesce(v_inserted, false) then
    return false;
  end if;

  update public.profiles
  set plan = 'pro',
      plan_expires_at = greatest(coalesce(plan_expires_at, now()), now())
                        + make_interval(days => p_days)
  where id = p_user_id;

  return true;
end;
$$;

revoke all on function public.apply_pro_payment(text, uuid, integer, text, integer) from public;
revoke all on function public.apply_pro_payment(text, uuid, integer, text, integer) from anon, authenticated;
grant execute on function public.apply_pro_payment(text, uuid, integer, text, integer) to service_role;
