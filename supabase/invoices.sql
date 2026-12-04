-- Run this in the Supabase SQL Editor before deploying the invoice changes.

alter table public.invoices add column if not exists invoice_number text;
alter table public.invoices add column if not exists paid_at timestamptz;

-- Give existing invoices a stable number based on creation order per user.
with numbered as (
  select
    id,
    'INV-' || lpad(
      row_number() over (partition by user_id order by created_at, id)::text,
      3,
      '0'
    ) as num
  from public.invoices
  where invoice_number is null
)
update public.invoices i
set invoice_number = numbered.num
from numbered
where i.id = numbered.id;

-- Best available approximation for invoices that were already marked paid.
update public.invoices
set paid_at = created_at
where status = 'paid' and paid_at is null;

create unique index if not exists invoices_user_number_key
  on public.invoices (user_id, invoice_number);

-- Allocate the next number for new invoices. Existing numbers never change.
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
