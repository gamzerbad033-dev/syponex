alter table public.live_funding_accounts drop constraint live_funding_accounts_provider_check,
  add constraint live_funding_accounts_provider_check check (provider in ('paystack','flutterwave'));
alter table public.live_wallet_deposits drop constraint live_wallet_deposits_provider_check,
  add constraint live_wallet_deposits_provider_check check (provider in ('paystack','flutterwave'));

create table public.flutterwave_account_requests (
  user_id uuid primary key references public.live_wallets(user_id),
  reference text not null unique default ('SYP-VA-' || gen_random_uuid()::text),
  status text not null default 'pending' check(status in ('pending','retry','assigned')),
  order_ref text,
  consent_at timestamptz not null default now()
);
alter table public.flutterwave_account_requests enable row level security;
revoke all on public.flutterwave_account_requests from public, anon, authenticated, service_role;
grant select(user_id,status) on public.flutterwave_account_requests to authenticated;
create policy own_flutterwave_request on public.flutterwave_account_requests for select to authenticated using(user_id=(select auth.uid()));
grant select,update on public.flutterwave_account_requests to service_role;

create function public.claim_flutterwave_request(owner_id uuid) returns table(tx_ref text, identity_number text)
language plpgsql security definer set search_path='' as $$
declare ref text;
begin
  if exists(select from public.live_funding_accounts where user_id=owner_id)
    or exists(select from public.live_account_requests where user_id=owner_id and status='pending') then return; end if;
  insert into public.flutterwave_account_requests(user_id) values(owner_id)
  on conflict(user_id) do update set consent_at=now(),status='pending' where flutterwave_account_requests.status='retry'
  returning reference into ref;
  if ref is null then return; end if;
  return query select ref,s.decrypted_secret from public.identity_submissions i
    join vault.decrypted_secrets s on s.id=i.nin_secret where i.user_id=owner_id;
  if not found then raise exception 'Profile identity unavailable'; end if;
end $$;

create function public.finish_flutterwave_request(owner_id uuid, ref text, provider_order text, bank text, title text, number_value text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform from public.flutterwave_account_requests where user_id=owner_id and reference=ref for update;
  if not found then raise exception 'Unknown request'; end if;
  insert into public.live_funding_accounts(user_id,provider,provider_account_reference,bank_name,account_name,account_number)
  values(owner_id,'flutterwave',ref,bank,title,number_value) on conflict(user_id) do nothing;
  if not exists(select from public.live_funding_accounts where user_id=owner_id and provider='flutterwave' and provider_account_reference=ref and account_number=number_value) then raise exception 'Account conflict'; end if;
  update public.flutterwave_account_requests set status='assigned',order_ref=provider_order where user_id=owner_id;
end $$;
revoke all on function public.claim_flutterwave_request(uuid),public.finish_flutterwave_request(uuid,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.claim_flutterwave_request(uuid),public.finish_flutterwave_request(uuid,text,text,text,text,text) to service_role;
