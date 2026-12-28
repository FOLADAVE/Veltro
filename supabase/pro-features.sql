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


