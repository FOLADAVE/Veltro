-- Run this in the Supabase SQL Editor before going live with payments.
--
-- It records every Paystack reference that has been used to grant Pro, so a
-- webhook retry (or the checkout return page) cannot add time twice.

create table if not exists public.payments (
  reference text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null,
  currency text not null,
  plan text not null default 'pro',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;

create index if not exists payments_user_id_idx on public.payments (user_id);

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

  -- Already processed: do not add the days again.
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

grant select, insert, update on public.payments to service_role;
