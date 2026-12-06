-- Donations through Stripe.
-- * Records are written ONLY by the server's webhook handler (service role), after
--   Stripe's signature is verified. Nothing in the browser can create a donation.
-- * finance.* stays unexposed; the webhook reaches it through SECURITY DEFINER
--   functions that only service_role may execute.
-- * Donating unlocks nothing: GCN's core is free.

alter table finance.donations
  add column if not exists payment_intent_id text,
  add column if not exists stripe_customer_id text,
  add column if not exists checkout_session_id text,
  add column if not exists subscription_id text,
  add column if not exists amount_refunded_cents bigint not null default 0 check (amount_refunded_cents >= 0),
  add column if not exists livemode boolean not null default false;
create index if not exists donations_donor_idx on finance.donations (donor_user_id, created_at desc);
create index if not exists donations_pi_idx on finance.donations (payment_intent_id) where payment_intent_id is not null;

create table if not exists finance.donors (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique,
  created_at         timestamptz not null default now()
);
alter table finance.donors enable row level security;
create policy "no api access" on finance.donors for all to public using (false) with check (false);

-- Idempotent: Stripe retries webhooks, so the same payment may arrive more than once.
create or replace function public.record_donation(
  p_provider_payment_id text,
  p_payment_intent_id   text,
  p_amount_cents        bigint,
  p_currency            text,
  p_recurring           boolean,
  p_user_id             uuid,
  p_customer_id         text,
  p_session_id          text,
  p_subscription_id     text,
  p_livemode            boolean
) returns boolean            -- true = newly recorded, false = already known
language plpgsql security definer set search_path = ''
as $$
declare
  inserted boolean;
  uid uuid := p_user_id;
begin
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'donation amount must be positive' using errcode = '22023';
  end if;
  -- A user id is only trusted if that account exists (it was set by our own server).
  if uid is not null and not exists (select 1 from auth.users where id = uid) then
    uid := null;
  end if;

  insert into finance.donations (
    donor_user_id, provider, provider_payment_id, payment_intent_id, amount_cents, currency,
    recurring, status, stripe_customer_id, checkout_session_id, subscription_id, livemode)
  values (
    uid, 'stripe', p_provider_payment_id, p_payment_intent_id, p_amount_cents, upper(p_currency),
    coalesce(p_recurring, false), 'succeeded', p_customer_id, p_session_id, p_subscription_id, coalesce(p_livemode, false))
  on conflict (provider, provider_payment_id) do nothing;
  inserted := found;

  if uid is not null and p_customer_id is not null then
    insert into finance.donors (user_id, stripe_customer_id) values (uid, p_customer_id)
    on conflict (user_id) do nothing;
  end if;
  return inserted;
end;
$$;

create or replace function public.record_donation_refund(p_payment_intent_id text, p_amount_refunded_cents bigint)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  n integer;
begin
  update finance.donations
     set amount_refunded_cents = greatest(amount_refunded_cents, p_amount_refunded_cents),
         status = case when greatest(amount_refunded_cents, p_amount_refunded_cents) >= amount_cents
                       then 'refunded' else status end
   where provider = 'stripe' and payment_intent_id = p_payment_intent_id;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.record_donation(text, text, bigint, text, boolean, uuid, text, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.record_donation_refund(text, bigint) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.record_donation(text, text, bigint, text, boolean, uuid, text, text, text, boolean) to service_role';
    execute 'grant execute on function public.record_donation_refund(text, bigint) to service_role';
  end if;
end;
$$;

-- Caller-scoped reads for the signed-in donor (settings page, billing portal).
create or replace function public.my_donations()
returns table (amount_cents bigint, currency text, recurring boolean, status text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select d.amount_cents, d.currency::text, d.recurring, d.status, d.created_at
    from finance.donations d
   where d.donor_user_id = (select auth.uid())
   order by d.created_at desc
   limit 50;
$$;

create or replace function public.my_stripe_customer()
returns text language sql stable security definer set search_path = ''
as $$ select stripe_customer_id from finance.donors where user_id = (select auth.uid()); $$;

revoke execute on function public.my_donations() from public, anon;
revoke execute on function public.my_stripe_customer() from public, anon;
grant execute on function public.my_donations() to authenticated;
grant execute on function public.my_stripe_customer() to authenticated;
