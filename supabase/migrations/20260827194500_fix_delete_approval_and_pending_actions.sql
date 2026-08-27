create or replace view public.ledger_overview as
select
  l.id as ledger_id,
  l.user_a_id,
  l.user_b_id,
  l.currency,
  case when l.user_a_id = auth.uid() then l.user_b_id else l.user_a_id end as counterparty_id,
  cp.display_name as counterparty_display_name,
  coalesce((
    select sum(
      case
        when t.status = 'CONFIRMED' and t.from_user_id = l.user_a_id and t.to_user_id = l.user_b_id then t.amount_minor
        when t.status = 'CONFIRMED' and t.from_user_id = l.user_b_id and t.to_user_id = l.user_a_id then -t.amount_minor
        else 0
      end
    )
    from public.transactions t
    where t.ledger_id = l.id
  ), 0)::bigint as balance_for_user_a,
  (
    select count(*)::int
    from public.transactions t
    where t.ledger_id = l.id
      and t.status = 'PENDING'
      and t.created_by <> auth.uid()
  ) + (
    select count(*)::int
    from public.transaction_delete_requests dr
    where dr.ledger_id = l.id
      and dr.status = 'PENDING'
      and dr.requested_by <> auth.uid()
  ) as pending_count,
  (
    select max(t.created_at)
    from public.transactions t
    where t.ledger_id = l.id
  ) as last_transaction_at
from public.ledgers l
join public.ledger_members lm on lm.ledger_id = l.id and lm.user_id = auth.uid()
join public.profiles cp on cp.id = case when l.user_a_id = auth.uid() then l.user_b_id else l.user_a_id end
where l.status = 'ACTIVE';

create or replace function public.approve_transaction_delete(p_transaction_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_request public.transaction_delete_requests%rowtype;
  v_ledger_id uuid;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_request
  from public.transaction_delete_requests
  where transaction_id = p_transaction_id
    and status = 'PENDING'
  for update;

  if v_request.id is null or not public.is_ledger_member(v_request.ledger_id, v_actor) then
    raise exception 'Delete request not found';
  end if;

  if v_request.requested_by = v_actor then
    raise exception 'Requester cannot approve their own delete request';
  end if;

  v_ledger_id := v_request.ledger_id;

  update public.transaction_delete_requests
  set status = 'APPROVED',
      approved_by = v_actor
  where id = v_request.id;

  delete from public.transactions
  where reversal_of_id = p_transaction_id;

  delete from public.transactions
  where id = p_transaction_id;

  insert into public.audit_events (actor_user_id, ledger_id, event_type, safe_metadata)
  values (
    v_actor,
    v_ledger_id,
    'transaction.delete_approved',
    jsonb_build_object('transaction_id', p_transaction_id, 'request_id', v_request.id)
  );

  return v_ledger_id;
end;
$$;

grant execute on function public.approve_transaction_delete(uuid) to authenticated;
