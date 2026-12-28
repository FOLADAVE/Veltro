-- Run this in the Supabase SQL Editor.
--
-- RLS lets a signed-in user update their own profiles row, which currently
-- includes plan and plan_expires_at. That means anyone could call the Supabase
-- API with the public anon key and make themselves Pro.
--
-- Table-level UPDATE is removed and only the harmless profile columns are
-- granted back. The Paystack webhook/verification use the service role, which
-- keeps full update access.

revoke update on public.profiles from public;
revoke update on public.profiles from anon, authenticated;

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
