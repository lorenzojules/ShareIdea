-- Donations: only the server (service_role) records them; donors read only their own.
\set dan '''00000000-0000-0000-0000-0000000000f1'''
\set eve '''00000000-0000-0000-0000-0000000000f2'''
insert into auth.users (id, email) values (:dan, 'dan@example.org'), (:eve, 'eve@example.org');

-- Members cannot record donations or touch the finance schema.
set role authenticated;
select test.login(:dan);
do $$ begin
  perform public.record_donation(p_provider_payment_id => 'pi_fake', p_amount_cents => 5000, p_currency => 'usd', p_recurring => false, p_livemode => false, p_payment_intent_id => 'pi_fake', p_user_id => '00000000-0000-0000-0000-0000000000f1', p_customer_id => 'cus_x');
  raise exception 'ASSERTION FAILED: member recorded a donation';
exception when insufficient_privilege then raise notice 'ok - D1 members cannot record donations';
end $$;
do $$ begin
  perform 1 from finance.donations;
  raise exception 'ASSERTION FAILED: member read finance schema';
exception when insufficient_privilege then raise notice 'ok - D2 finance schema closed to members';
end $$;
reset role;

-- The webhook (service role) records; retries are ignored.
set role service_role;
select test.assert(public.record_donation(p_provider_payment_id => 'pi_1', p_amount_cents => 2500, p_currency => 'usd', p_recurring => false, p_livemode => false, p_payment_intent_id => 'pi_1', p_user_id => :dan, p_customer_id => 'cus_dan', p_session_id => 'cs_1'), 'D3 webhook records a one-time donation');
select test.assert(not public.record_donation(p_provider_payment_id => 'pi_1', p_amount_cents => 2500, p_currency => 'usd', p_recurring => false, p_livemode => false, p_payment_intent_id => 'pi_1', p_user_id => :dan, p_customer_id => 'cus_dan', p_session_id => 'cs_1'), 'D4 a retried webhook is not double-counted');
select test.assert(public.record_donation(p_provider_payment_id => 'in_1', p_amount_cents => 1000, p_currency => 'usd', p_recurring => true, p_livemode => false, p_payment_intent_id => 'pi_2', p_user_id => :dan, p_customer_id => 'cus_dan', p_subscription_id => 'sub_1'), 'D5 monthly payment recorded');
select test.assert(public.record_donation(p_provider_payment_id => 'pi_3', p_amount_cents => 700, p_currency => 'usd', p_recurring => false, p_livemode => false, p_payment_intent_id => 'pi_3', p_user_id => '00000000-0000-0000-0000-0000000000ff'), 'D6 unknown user id still records the gift');
do $$ begin
  perform public.record_donation(p_provider_payment_id => 'pi_bad', p_amount_cents => 0, p_currency => 'usd', p_recurring => false, p_livemode => false, p_payment_intent_id => 'pi_bad');
  raise exception 'ASSERTION FAILED: zero donation accepted';
exception when invalid_parameter_value then raise notice 'ok - D7 non-positive amount rejected';
end $$;
select test.assert(public.record_donation_refund('pi_1', 1000) = 1, 'D8 partial refund applied');
reset role;
select test.assert((select status = 'succeeded' and amount_refunded_cents = 1000 from finance.donations where provider_payment_id = 'pi_1'), 'D8 partial refund keeps the gift counted');
set role service_role;
select public.record_donation_refund('pi_1', 2500);
reset role;
select test.assert((select status = 'refunded' from finance.donations where provider_payment_id = 'pi_1'), 'D9 full refund marks refunded');
select test.assert((select donor_user_id is null from finance.donations where provider_payment_id = 'pi_3'), 'D6 unknown user id is not linked');

-- Donors see only their own history and customer id.
set role authenticated;
select test.login(:dan);
select test.assert((select count(*) = 2 from public.my_donations()), 'D10 donor sees own donations');
select test.assert((select public.my_stripe_customer() = 'cus_dan'), 'D11 donor gets own customer id for the billing portal');
select test.login(:eve);
select test.assert((select count(*) = 0 from public.my_donations()), 'D12 other members see no one else''s donations');
select test.assert((select public.my_stripe_customer() is null), 'D12 other members get no customer id');
reset role;

-- Deleting the account keeps the financial record but unlinks the person.
delete from auth.users where id = :dan;
select test.assert((select count(*) = 2 from finance.donations where provider_payment_id in ('pi_1','in_1') and donor_user_id is null), 'D13 account deletion unlinks but keeps records');
select test.assert((select count(*) = 0 from finance.donors), 'D13 donor link removed with the account');
