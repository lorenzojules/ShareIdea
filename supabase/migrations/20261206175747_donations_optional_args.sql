-- Optional Stripe identifiers get SQL defaults so callers (and generated types) can omit them.
drop function public.record_donation(text, text, bigint, text, boolean, uuid, text, text, text, boolean);

create function public.record_donation(
  p_provider_payment_id text,
  p_amount_cents        bigint,
  p_currency            text,
  p_recurring           boolean,
  p_livemode            boolean,
  p_payment_intent_id   text default null,
  p_user_id             uuid default null,
  p_customer_id         text default null,
  p_session_id          text default null,
  p_subscription_id     text default null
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

revoke execute on function public.record_donation(text, bigint, text, boolean, boolean, text, uuid, text, text, text) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.record_donation(text, bigint, text, boolean, boolean, text, uuid, text, text, text) to service_role';
  end if;
end;
$$;
