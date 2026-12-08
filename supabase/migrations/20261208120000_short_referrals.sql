lock table public.platform_members in share row exclusive mode;

create table public.referral_codes (
  code text primary key,
  user_id uuid not null references public.platform_members(user_id) on delete cascade deferrable initially deferred
);
create index referral_codes_owner on public.referral_codes(user_id);
alter table public.referral_codes enable row level security;
revoke all on public.referral_codes from public, anon, authenticated;
insert into public.referral_codes select code, user_id from public.platform_members;

create function public.allocate_referral(owner_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare candidate text;
begin
  loop
    candidate := upper(left(replace(gen_random_uuid()::text,'-',''),7));
    insert into public.referral_codes values(candidate,owner_id) on conflict do nothing;
    if found then return candidate; end if;
  end loop;
end $$;
revoke all on function public.allocate_referral(uuid) from public,anon,authenticated;

update public.platform_members set code=public.allocate_referral(user_id) where code ~ '^SYP-[A-F0-9]{20}$';
alter table public.platform_members alter column code drop default;

create or replace function public.capture_member() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.platform_members(user_id,code,invited_by)
  values(new.id,public.allocate_referral(new.id),
    (select user_id from public.referral_codes where code=upper(trim(new.raw_user_meta_data->>'referral'))));
  return new;
end $$;

create or replace function public.valid_referral(candidate text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.referral_codes where code=upper(trim(candidate)));
$$;

create function public.set_member_referral(member_id uuid, requested_code text, expected_code text) returns void
language plpgsql security definer set search_path='' as $$
declare previous text; normalized text:=upper(trim(requested_code));
begin
  perform public.require_syponex_admin();
  if normalized is null or normalized !~ '^[A-Z0-9]{3,12}$' then raise exception 'Invalid code'; end if;
  select code into strict previous from public.platform_members where user_id=member_id for update;
  if previous=normalized then return; end if;
  if previous is distinct from expected_code then raise exception 'Code has changed'; end if;
  insert into public.referral_codes values(normalized,member_id) on conflict do nothing;
  if not exists(select from public.referral_codes where code=normalized and user_id=member_id)
    then raise exception 'Code taken' using errcode='23505'; end if;
  update public.platform_members set code=normalized where user_id=member_id;
  insert into public.operation_history(actor,outcome,details) values(auth.uid(),'Referral code updated',
    jsonb_build_object('member',member_id,'previous',previous,'current',normalized));
end $$;
revoke all on function public.set_member_referral(uuid,text,text) from public,anon,authenticated;
grant execute on function public.set_member_referral(uuid,text,text) to authenticated;
