-- Run this in the Supabase SQL Editor once, after invoices.sql.
-- Adds individual payments to invoices (deposits, 60% / 40%, instalments).
-- Safe to run more than once.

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

-- Keep existing paid invoices intact: create one payment row for each invoice
-- that was already marked Paid before this file was run.
insert into public.invoice_payments (user_id, invoice_id, amount, paid_on, method)
select i.user_id,
       i.id,
       i.amount,
       coalesce(i.paid_at::date, i.created_at::date),
       'transfer'
from public.invoices i
where i.status = 'paid'
  and not exists (
    select 1 from public.invoice_payments p where p.invoice_id = i.id
  );

-- Never allow recorded payments to add up to more than the invoice amount.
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

-- Keep invoices.status and invoices.paid_at in sync with the recorded payments.
-- "Partially paid" is calculated in the app when 0 < paid < amount, so the
-- stored status column does not need to change.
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

-- If an invoice amount is edited, make sure status still matches the payments.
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
