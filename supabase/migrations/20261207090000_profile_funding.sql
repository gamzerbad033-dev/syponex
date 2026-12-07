create table public.identity_submissions (
  user_id uuid primary key references auth.users(id),
  nin_secret uuid not null unique references vault.secrets(id),
  submitted_at timestamptz not null default now()
);
alter table public.identity_submissions enable row level security;
revoke all on public.identity_submissions from public, anon, authenticated, service_role;
grant select(user_id) on public.identity_submissions to authenticated;
create policy own_submission on public.identity_submissions for select to authenticated using (user_id = (select auth.uid()));

create function public.record_nin(owner_id uuid, nin_value text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if nin_value is null or nin_value !~ '^[0-9]{11}$' then raise exception 'Invalid NIN'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  if not exists(select from public.identity_submissions where user_id=owner_id) then
    insert into public.identity_submissions(user_id,nin_secret)
    values(owner_id,vault.create_secret(nin_value));
  end if;
end $$;
revoke all on function public.record_nin(uuid,text) from public, anon, authenticated;
grant execute on function public.record_nin(uuid,text) to service_role;

create table public.wallet_checkout_requests (
  reference text primary key,
  user_id uuid not null,
  funding_account_id uuid not null,
  amount_kobo bigint not null check(amount_kobo between 10000 and 1000000000000),
  created_at timestamptz not null default now(),
  foreign key(user_id,funding_account_id) references public.live_funding_accounts(user_id,id)
);
alter table public.wallet_checkout_requests enable row level security;
revoke all on public.wallet_checkout_requests from public,anon,authenticated,service_role;
grant select,insert on public.wallet_checkout_requests to service_role;
