do $$
begin
  if not exists (select 1 from pg_type where typname = 'transaction_delete_request_status') then
    create type public.transaction_delete_request_status as enum ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
  end if;
end;
$$;

create table if not exists public.transaction_delete_requests (
  id uuid primary key default extensions.gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  ledger_id uuid not null references public.ledgers(id) on delete cascade,
  requested_by uuid not null references public.profiles(id),
  approved_by uuid references public.profiles(id),
  status public.transaction_delete_request_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transaction_delete_requests_distinct_users check (approved_by is null or approved_by <> requested_by)
);

create unique index if not exists transaction_delete_requests_one_pending
  on public.transaction_delete_requests (transaction_id)
  where status = 'PENDING';

drop trigger if exists transaction_delete_requests_touch_updated_at on public.transaction_delete_requests;
create trigger transaction_delete_requests_touch_updated_at before update on public.transaction_delete_requests
for each row execute function public.touch_updated_at();

alter table public.transaction_delete_requests enable row level security;

drop policy if exists transaction_delete_requests_member_read on public.transaction_delete_requests;
create policy transaction_delete_requests_member_read on public.transaction_delete_requests
for select using (public.is_ledger_member(ledger_id));

create or replace function public.request_transaction_delete(p_transaction_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_tx public.transactions%rowtype;
  v_request_id uuid;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;

  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if v_tx.id is null or not public.is_ledger_member(v_tx.ledger_id, v_actor) then
    raise exception 'Transaction not found';
  end if;

  insert into public.transaction_delete_requests (transaction_id, ledger_id, requested_by)
  values (v_tx.id, v_tx.ledger_id, v_actor)
  on conflict (transaction_id) where status = 'PENDING'
  do update set requested_by = public.transaction_delete_requests.requested_by
  returning id into v_request_id;

  insert into public.audit_events (actor_user_id, ledger_id, event_type, safe_metadata)
  values (
    v_actor,
    v_tx.ledger_id,
    'transaction.delete_requested',
    jsonb_build_object('transaction_id', v_tx.id, 'request_id', v_request_id)
  );

  return v_request_id;
end;
$$;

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

create or replace function public.reject_transaction_delete(p_transaction_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_request public.transaction_delete_requests%rowtype;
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
    update public.transaction_delete_requests
    set status = 'CANCELLED'
    where id = v_request.id;

    insert into public.audit_events (actor_user_id, ledger_id, event_type, safe_metadata)
    values (
      v_actor,
      v_request.ledger_id,
      'transaction.delete_cancelled',
      jsonb_build_object('transaction_id', p_transaction_id, 'request_id', v_request.id)
    );
  else
    update public.transaction_delete_requests
    set status = 'REJECTED',
        approved_by = v_actor
    where id = v_request.id;

    insert into public.audit_events (actor_user_id, ledger_id, event_type, safe_metadata)
    values (
      v_actor,
      v_request.ledger_id,
      'transaction.delete_rejected',
      jsonb_build_object('transaction_id', p_transaction_id, 'request_id', v_request.id)
    );
  end if;

  return v_request.ledger_id;
end;
$$;

revoke all on public.transaction_delete_requests from anon;
grant select on public.transaction_delete_requests to authenticated;
grant execute on function public.request_transaction_delete(uuid) to authenticated;
grant execute on function public.approve_transaction_delete(uuid) to authenticated;
grant execute on function public.reject_transaction_delete(uuid) to authenticated;
