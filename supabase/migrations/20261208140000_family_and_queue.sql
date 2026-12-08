alter table public.beneficiaries add column planned_naira integer check(planned_naira between 1 and 1000000);
grant update(planned_naira) on public.beneficiaries to authenticated;

create function public.staff_action_queue() returns table(kind text, reference text, opened_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.require_syponex_admin();
  return query select q.kind,q.reference,q.opened_at from (
    select r.category as kind,r.id::text as reference,r.created_at as opened_at
    from public.member_requests r where r.status='Pending'
    union all
    select 'Airtime'::text,a.reference,a.created_at from public.airtime_orders a where a.status='pending'
  ) q order by q.opened_at,q.reference limit 20;
end $$;
revoke all on function public.staff_action_queue() from public,anon,authenticated;
grant execute on function public.staff_action_queue() to authenticated;
