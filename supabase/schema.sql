-- Veltro database schema for a BRAND-NEW Supabase project.
--
-- Do NOT run this on the existing production database. It is the full baseline
-- for a fresh project; existing installations should run the incremental files:
-- payments.sql, protect-plan.sql, invoices.sql, invoice_payments.sql, and
-- pro-features.sql.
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
  logo_data_url text,
  bank_name text,
  bank_account_number text,
  bank_account_name text,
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
grant update (
  full_name,
  business_name,
  avatar_url,
  logo_data_url,
  bank_name,
  bank_account_number,
  bank_account_name
) on public.profiles to authenticated;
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

-- ==================== INVOICE PAYMENTS ====================

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  paid_on date not null default current_date,
  method text not null default 'transfer'
    check (method in ('transfer', 'cash', 'paystack', 'other')),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists invoice_payments_user_id_idx
  on public.invoice_payments (user_id);
create index if not exists invoice_payments_invoice_id_idx
  on public.invoice_payments (invoice_id);
create index if not exists invoice_payments_user_paid_on_idx
  on public.invoice_payments (user_id, paid_on);

alter table public.invoice_payments enable row level security;

drop policy if exists "Users can view own invoice payments" on public.invoice_payments;
create policy "Users can view own invoice payments"
  on public.invoice_payments for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own invoice payments" on public.invoice_payments;
create policy "Users can insert own invoice payments"
  on public.invoice_payments for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.invoices i
      where i.id = invoice_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own invoice payments" on public.invoice_payments;
create policy "Users can update own invoice payments"
  on public.invoice_payments for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.invoices i
      where i.id = invoice_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own invoice payments" on public.invoice_payments;
create policy "Users can delete own invoice payments"
  on public.invoice_payments for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.invoice_payments to authenticated;

create or replace function public.check_invoice_payment_amount()
returns trigger
language plpgsql
as $$
declare
  v_invoice_amount numeric(14, 2);
  v_other_paid numeric(14, 2);
begin
  select amount into v_invoice_amount
  from public.invoices where id = new.invoice_id;

  if v_invoice_amount is null then
    raise exception 'Invoice not found';
  end if;

  select coalesce(sum(amount), 0) into v_other_paid
  from public.invoice_payments
  where invoice_id = new.invoice_id
    and (tg_op = 'INSERT' or id is distinct from new.id);

  if v_other_paid + new.amount > v_invoice_amount then
    raise exception 'Payment exceeds the invoice balance';
  end if;

  return new;
end;
$$;

drop trigger if exists check_invoice_payment_amount on public.invoice_payments;
create trigger check_invoice_payment_amount
before insert or update of amount, invoice_id on public.invoice_payments
for each row execute function public.check_invoice_payment_amount();

create or replace function public.sync_invoice_status_from_payments()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice_id uuid;
  v_amount numeric(14, 2);
  v_paid numeric(14, 2);
  v_status text;
begin
  v_invoice_id := coalesce(new.invoice_id, old.invoice_id);

  select amount, status into v_amount, v_status
  from public.invoices where id = v_invoice_id;
  if not found then
    return null;
  end if;

  select coalesce(sum(amount), 0) into v_paid
  from public.invoice_payments where invoice_id = v_invoice_id;

  if v_paid >= v_amount then
    if v_status is distinct from 'paid' then
      update public.invoices set status = 'paid' where id = v_invoice_id;
    end if;
  elsif v_status = 'paid' or v_status = 'draft' then
    update public.invoices set status = 'sent' where id = v_invoice_id;
  end if;

  return null;
end;
$$;

drop trigger if exists sync_invoice_status_from_payments on public.invoice_payments;
create trigger sync_invoice_status_from_payments
after insert or update or delete on public.invoice_payments
for each row execute function public.sync_invoice_status_from_payments();

create or replace function public.sync_invoice_after_amount_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paid numeric(14, 2);
begin
  select coalesce(sum(amount), 0) into v_paid
  from public.invoice_payments where invoice_id = new.id;

  if v_paid > new.amount then
    raise exception 'Invoice amount cannot be less than payments already recorded';
  end if;

  if v_paid >= new.amount and new.status is distinct from 'paid' then
    update public.invoices set status = 'paid' where id = new.id;
  elsif v_paid < new.amount and new.status = 'paid' then
    update public.invoices set status = 'sent' where id = new.id;
  end if;

  return null;
end;
$$;

drop trigger if exists sync_invoice_after_amount_change on public.invoices;
create trigger sync_invoice_after_amount_change
after update of amount on public.invoices
for each row execute function public.sync_invoice_after_amount_change();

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

-- ==================== PRO FEATURES (line items, PDF profile, Free caps) ====================
-- Veltro Pro features — incremental update for the EXISTING production database.
--
-- Run this once in the Supabase SQL Editor. It is safe to run more than once.
-- It adds:
--   1. Business profile columns for PDF invoices (logo + bank details)
--   2. Free invoice line items
--   3. Database-enforced Free plan limits (5 active clients, 5 projects, 25 invoices)
--   4. Automatic invoice total sync when line items change
--
-- Existing data is never deleted. When Pro expires, all data stays intact and
-- only NEW additions are blocked until the user upgrades again.

-- ==================== 1. BUSINESS PROFILE ====================

alter table public.profiles
  add column if not exists logo_data_url text,
  add column if not exists bank_name text,
  add column if not exists bank_account_number text,
  add column if not exists bank_account_name text;

-- Keep plan and plan_expires_at locked (see protect-plan.sql) while allowing
-- users to edit their own business details.
revoke update on public.profiles from public;
revoke update on public.profiles from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (
  full_name,
  business_name,
  avatar_url,
  logo_data_url,
  bank_name,
  bank_account_number,
  bank_account_name
) on public.profiles to authenticated;
grant update on public.profiles to service_role;

-- ==================== 2. INVOICE LINE ITEMS (FREE) ====================

create table if not exists public.invoice_line_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  description text not null,
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  unit_price numeric(14, 2) not null check (unit_price > 0),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists invoice_line_items_user_id_idx
  on public.invoice_line_items (user_id);
create index if not exists invoice_line_items_invoice_id_idx
  on public.invoice_line_items (invoice_id, position);

alter table public.invoice_line_items enable row level security;

drop policy if exists "Users can view own invoice line items" on public.invoice_line_items;
create policy "Users can view own invoice line items"
  on public.invoice_line_items for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own invoice line items" on public.invoice_line_items;
create policy "Users can insert own invoice line items"
  on public.invoice_line_items for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.invoices i
      where i.id = invoice_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own invoice line items" on public.invoice_line_items;
create policy "Users can update own invoice line items"
  on public.invoice_line_items for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.invoices i
      where i.id = invoice_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own invoice line items" on public.invoice_line_items;
create policy "Users can delete own invoice line items"
  on public.invoice_line_items for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.invoice_line_items to authenticated;

-- Keep invoices.amount in sync with its line items. Legacy invoices with no
-- line items are left untouched, so existing amounts never change.
create or replace function public.sync_invoice_amount_from_items()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice_id uuid;
  v_total numeric(14, 2);
begin
  -- save_invoice_line_items() sets this while replacing a whole list, so the
  -- invoice amount is updated once at the end rather than after each row.
  if coalesce(current_setting('veltro.skip_item_sync', true), '0') = '1' then
    return null;
  end if;

  v_invoice_id := coalesce(new.invoice_id, old.invoice_id);

  if not exists (
    select 1 from public.invoice_line_items where invoice_id = v_invoice_id
  ) then
    return null;
  end if;

  select coalesce(sum(quantity * unit_price), 0)
  into v_total
  from public.invoice_line_items
  where invoice_id = v_invoice_id;

  if v_total <= 0 then
    raise exception 'Invoice total must be greater than ₦0.';
  end if;

  -- This update fires sync_invoice_after_amount_change(), which blocks totals
  -- below payments already recorded and keeps paid/sent status accurate.
  update public.invoices
  set amount = v_total
  where id = v_invoice_id
    and amount is distinct from v_total;

  return null;
end;
$$;

drop trigger if exists sync_invoice_amount_from_items on public.invoice_line_items;
create trigger sync_invoice_amount_from_items
after insert or update or delete on public.invoice_line_items
for each row execute function public.sync_invoice_amount_from_items();

-- Replace all line items for an invoice in one atomic call. This avoids
-- intermediate totals failing the overpayment guard while items are edited.
create or replace function public.save_invoice_line_items(
  p_invoice_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_item jsonb;
  v_total numeric(14, 2) := 0;
  v_pos integer := 0;
  v_desc text;
  v_qty numeric(10, 2);
  v_price numeric(14, 2);
begin
  select user_id into v_user_id
  from public.invoices
  where id = p_invoice_id;

  if v_user_id is null or v_user_id <> auth.uid() then
    raise exception 'Invoice not found';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Invalid line items';
  end if;

  perform set_config('veltro.skip_item_sync', '1', true);
  delete from public.invoice_line_items where invoice_id = p_invoice_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_desc := trim(coalesce(v_item ->> 'description', ''));
    v_qty := (v_item ->> 'quantity')::numeric;
    v_price := (v_item ->> 'unit_price')::numeric;

    if v_desc = '' then
      raise exception 'Each line item needs a description.';
    end if;
    if v_qty is null or v_qty <= 0 or v_price is null or v_price <= 0 then
      raise exception 'Quantity and unit price must be greater than 0.';
    end if;

    v_total := v_total + v_qty * v_price;

    insert into public.invoice_line_items
      (user_id, invoice_id, description, quantity, unit_price, position)
    values
      (v_user_id, p_invoice_id, v_desc, v_qty, v_price, v_pos);

    v_pos := v_pos + 1;
  end loop;

  perform set_config('veltro.skip_item_sync', '0', true);

  if v_total > 0 then
    -- Fires sync_invoice_after_amount_change() once with the final total.
    update public.invoices
    set amount = v_total
    where id = p_invoice_id;
  end if;
end;
$$;

revoke all on function public.save_invoice_line_items(uuid, jsonb) from public;
revoke all on function public.save_invoice_line_items(uuid, jsonb) from anon;
grant execute on function public.save_invoice_line_items(uuid, jsonb) to authenticated;

-- ==================== 3. PLAN HELPER ====================

-- Mirrors getEffectivePlan() in src/lib/plan.ts: an account with no expiry date
-- is treated as Pro (legacy upgrades); an expired date means Free.
create or replace function public.veltro_is_pro(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user_id
      and plan = 'pro'
      and (plan_expires_at is null or plan_expires_at > now())
  );
$$;

-- ==================== 4. FREE PLAN LIMITS ====================

create or replace function public.check_free_client_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_active integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  if public.veltro_is_pro(new.user_id) then
    return new;
  end if;

  select count(*) into v_active
  from public.clients
  where user_id = new.user_id
    and status = 'active'
    and (tg_op = 'INSERT' or id is distinct from new.id);

  if v_active >= 5 then
    raise exception 'Free plan allows up to 5 active clients. Upgrade to Pro for unlimited.';
  end if;

  return new;
end;
$$;

drop trigger if exists check_free_client_limit on public.clients;
create trigger check_free_client_limit
before insert or update of status on public.clients
for each row execute function public.check_free_client_limit();

create or replace function public.check_free_project_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if public.veltro_is_pro(new.user_id) then
    return new;
  end if;

  select count(*) into v_count
  from public.projects
  where user_id = new.user_id;

  if v_count >= 5 then
    raise exception 'Free plan allows up to 5 projects. Upgrade to Pro for unlimited.';
  end if;

  return new;
end;
$$;

drop trigger if exists check_free_project_limit on public.projects;
create trigger check_free_project_limit
before insert on public.projects
for each row execute function public.check_free_project_limit();

create or replace function public.check_free_invoice_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if public.veltro_is_pro(new.user_id) then
    return new;
  end if;

  select count(*) into v_count
  from public.invoices
  where user_id = new.user_id;

  if v_count >= 25 then
    raise exception 'Free plan allows up to 25 invoices. Upgrade to Pro for unlimited.';
  end if;

  return new;
end;
$$;

drop trigger if exists check_free_invoice_limit on public.invoices;
create trigger check_free_invoice_limit
before insert on public.invoices
for each row execute function public.check_free_invoice_limit();
