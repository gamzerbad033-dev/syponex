create table public.beneficiaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check(length(trim(nickname)) between 1 and 40),
  phone text not null check(phone ~ '^0[789][01][0-9]{8}$'),
  network text not null check(network in ('MTN','Airtel','Glo','T2')),
  unique(user_id,phone)
);
alter table public.beneficiaries enable row level security;
revoke all on public.beneficiaries from public,anon,authenticated;
grant select,delete,insert(nickname,phone,network),update(nickname,phone,network) on public.beneficiaries to authenticated;
create policy own_contacts on public.beneficiaries for all to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
