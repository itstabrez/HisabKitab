create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.ledger_status as enum ('ACTIVE', 'ARCHIVED');
create type public.transaction_status as enum ('PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED');
create type public.invite_status as enum ('ACTIVE', 'ACCEPTED', 'REVOKED', 'EXPIRED');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 80),
  phone text,
  avatar_url text,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ledgers (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references public.profiles(id) on delete cascade,
  user_b_id uuid not null references public.profiles(id) on delete cascade,
  user_low_id uuid generated always as (least(user_a_id, user_b_id)) stored,
  user_high_id uuid generated always as (greatest(user_a_id, user_b_id)) stored,
  currency char(3) not null default 'INR',
  status public.ledger_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ledgers_distinct_users check (user_a_id <> user_b_id),
  constraint ledgers_currency_upper check (currency = upper(currency)),
  constraint ledgers_unique_pair unique (user_low_id, user_high_id)
);

create table public.ledger_members (
  ledger_id uuid not null references public.ledgers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (ledger_id, user_id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers(id) on delete cascade,
  from_user_id uuid not null references public.profiles(id),
  to_user_id uuid not null references public.profiles(id),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'INR',
  note text check (note is null or char_length(note) <= 500),
  occurred_at timestamptz not null default now(),
  status public.transaction_status not null default 'PENDING',
  created_by uuid not null references public.profiles(id),
  confirmed_by uuid references public.profiles(id),
  confirmed_at timestamptz,
  reversal_of_id uuid references public.transactions(id),
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_distinct_users check (from_user_id <> to_user_id),
  constraint transactions_confirmed_has_actor check (
    (status = 'CONFIRMED' and confirmed_by is not null and confirmed_at is not null)
    or (status <> 'CONFIRMED' and (confirmed_at is null or confirmed_by is not null))
  ),
  constraint transactions_unique_idempotency unique (ledger_id, created_by, idempotency_key)
);

create unique index transactions_one_reversal_per_target
  on public.transactions (reversal_of_id)
  where reversal_of_id is not null;

create index transactions_ledger_status_idx on public.transactions (ledger_id, status, occurred_at desc);
create index transactions_from_to_idx on public.transactions (from_user_id, to_user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  label text,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  accepted_by uuid references public.profiles(id),
  accepted_at timestamptz,
  status public.invite_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references public.profiles(id),
  ledger_id uuid references public.ledgers(id) on delete cascade,
  transaction_id uuid references public.transactions(id) on delete cascade,
  event_type text not null,
  safe_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

create trigger ledgers_touch_updated_at before update on public.ledgers
for each row execute function public.touch_updated_at();

create trigger transactions_touch_updated_at before update on public.transactions
for each row execute function public.touch_updated_at();

create trigger invites_touch_updated_at before update on public.invites
for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1), 'New user')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_ledger_member(p_ledger_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.ledger_members lm
    where lm.ledger_id = p_ledger_id
      and lm.user_id = p_user_id
  );
$$;

create or replace function public.ledger_counterparty(p_ledger_id uuid, p_user_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select case
    when l.user_a_id = p_user_id then l.user_b_id
    when l.user_b_id = p_user_id then l.user_a_id
    else null
  end
  from public.ledgers l
  where l.id = p_ledger_id;
$$;

create or replace function public.assert_transaction_members()
returns trigger
language plpgsql
as $$
declare
  ledger_currency char(3);
begin
  select currency into ledger_currency
  from public.ledgers
  where id = new.ledger_id;

  if ledger_currency is null then
    raise exception 'Ledger not found';
  end if;

  if new.currency <> ledger_currency then
    raise exception 'Transaction currency must match ledger currency';
  end if;

  if not public.is_ledger_member(new.ledger_id, new.from_user_id)
    or not public.is_ledger_member(new.ledger_id, new.to_user_id)
    or not public.is_ledger_member(new.ledger_id, new.created_by) then
    raise exception 'Transaction users must be ledger members';
  end if;

  if new.reversal_of_id is not null and not exists (
    select 1
    from public.transactions target
    where target.id = new.reversal_of_id
      and target.ledger_id = new.ledger_id
      and target.status = 'CONFIRMED'
  ) then
    raise exception 'Reversal target must be confirmed in the same ledger';
  end if;

  return new;
end;
$$;

create trigger transactions_assert_members before insert or update on public.transactions
for each row execute function public.assert_transaction_members();

alter table public.profiles enable row level security;
alter table public.ledgers enable row level security;
alter table public.ledger_members enable row level security;
alter table public.transactions enable row level security;
alter table public.invites enable row level security;
alter table public.audit_events enable row level security;

create policy profiles_self_read on public.profiles
for select using (id = auth.uid());

create policy profiles_counterparty_read on public.profiles
for select using (
  exists (
    select 1
    from public.ledger_members mine
    join public.ledger_members theirs on theirs.ledger_id = mine.ledger_id
    where mine.user_id = auth.uid()
      and theirs.user_id = profiles.id
  )
);

create policy profiles_self_update on public.profiles
for update using (id = auth.uid())
with check (id = auth.uid());

create policy ledgers_member_read on public.ledgers
for select using (public.is_ledger_member(id));

create policy ledger_members_member_read on public.ledger_members
for select using (public.is_ledger_member(ledger_id));

create policy transactions_member_read on public.transactions
for select using (public.is_ledger_member(ledger_id));

create policy invites_creator_read on public.invites
for select using (created_by = auth.uid());

create policy audit_member_read on public.audit_events
for select using (
  actor_user_id = auth.uid()
  or (ledger_id is not null and public.is_ledger_member(ledger_id))
);

create or replace view public.ledger_overview as
select
  l.id as ledger_id,
  l.user_a_id,
  l.user_b_id,
  l.currency,
  case when l.user_a_id = auth.uid() then l.user_b_id else l.user_a_id end as counterparty_id,
  cp.display_name as counterparty_display_name,
  coalesce(sum(
    case
      when t.status = 'CONFIRMED' and t.from_user_id = l.user_a_id and t.to_user_id = l.user_b_id then t.amount_minor
      when t.status = 'CONFIRMED' and t.from_user_id = l.user_b_id and t.to_user_id = l.user_a_id then -t.amount_minor
      else 0
    end
  ), 0)::bigint as balance_for_user_a,
  count(t.id) filter (where t.status = 'PENDING')::int as pending_count,
  max(t.created_at) as last_transaction_at
from public.ledgers l
join public.ledger_members lm on lm.ledger_id = l.id and lm.user_id = auth.uid()
join public.profiles cp on cp.id = case when l.user_a_id = auth.uid() then l.user_b_id else l.user_a_id end
left join public.transactions t on t.ledger_id = l.id
where l.status = 'ACTIVE'
group by l.id, cp.display_name;

create or replace function public.get_ledger_detail(p_ledger_id uuid)
returns table (
  ledger_id uuid,
  user_a_id uuid,
  user_b_id uuid,
  currency char(3),
  counterparty_id uuid,
  counterparty_display_name text,
  balance_for_user_a bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    l.id,
    l.user_a_id,
    l.user_b_id,
    l.currency,
    case when l.user_a_id = auth.uid() then l.user_b_id else l.user_a_id end,
    cp.display_name,
    coalesce(sum(
      case
        when t.status = 'CONFIRMED' and t.from_user_id = l.user_a_id and t.to_user_id = l.user_b_id then t.amount_minor
        when t.status = 'CONFIRMED' and t.from_user_id = l.user_b_id and t.to_user_id = l.user_a_id then -t.amount_minor
        else 0
      end
    ), 0)::bigint
  from public.ledgers l
  join public.profiles cp on cp.id = case when l.user_a_id = auth.uid() then l.user_b_id else l.user_a_id end
  left join public.transactions t on t.ledger_id = l.id
  where l.id = p_ledger_id
    and public.is_ledger_member(l.id)
  group by l.id, cp.display_name;
$$;

create or replace function public.create_invite(p_label text default null)
returns table (invite_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_token text;
  v_expires_at timestamptz := now() + interval '7 days';
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  v_token := replace(replace(rtrim(encode(extensions.gen_random_bytes(24), 'base64'), '='), '+', '-'), '/', '_');

  insert into public.invites (created_by, label, token_hash, expires_at)
  values (v_actor, nullif(trim(p_label), ''), extensions.digest(v_token, 'sha256'), v_expires_at)
  returning id, invites.expires_at into invite_id, expires_at;

  insert into public.audit_events (actor_user_id, event_type, safe_metadata)
  values (v_actor, 'invite.created', jsonb_build_object('invite_id', invite_id));

  token := v_token;
  return next;
end;
$$;

create or replace function public.accept_invite(invite_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_invite public.invites%rowtype;
  v_ledger_id uuid;
  v_user_a uuid;
  v_user_b uuid;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_invite
  from public.invites
  where token_hash = extensions.digest(invite_token, 'sha256')
  for update;

  if v_invite.id is null then
    raise exception 'Invite not found';
  end if;

  if v_invite.created_by = v_actor then
    raise exception 'You cannot accept your own invite';
  end if;

  if v_invite.status <> 'ACTIVE' or v_invite.expires_at <= now() then
    raise exception 'Invite is expired or already used';
  end if;

  v_user_a := least(v_invite.created_by, v_actor);
  v_user_b := greatest(v_invite.created_by, v_actor);

  insert into public.ledgers (user_a_id, user_b_id, currency)
  values (v_user_a, v_user_b, 'INR')
  on conflict (user_low_id, user_high_id) do update set updated_at = public.ledgers.updated_at
  returning id into v_ledger_id;

  insert into public.ledger_members (ledger_id, user_id)
  values (v_ledger_id, v_user_a), (v_ledger_id, v_user_b)
  on conflict do nothing;

  update public.invites
  set status = 'ACCEPTED',
      accepted_by = v_actor,
      accepted_at = now()
  where id = v_invite.id;

  insert into public.audit_events (actor_user_id, ledger_id, event_type, safe_metadata)
  values (v_actor, v_ledger_id, 'invite.accepted', jsonb_build_object('invite_id', v_invite.id));

  return v_ledger_id;
end;
$$;

create or replace function public.create_transaction(
  p_ledger_id uuid,
  p_direction text,
  p_amount_minor bigint,
  p_idempotency_key text,
  p_note text default null,
  p_occurred_at timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_counterparty uuid;
  v_currency char(3);
  v_transaction_id uuid;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if p_amount_minor <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;

  if p_direction not in ('GAVE', 'RECEIVED') then
    raise exception 'Invalid direction';
  end if;

  if not public.is_ledger_member(p_ledger_id, v_actor) then
    raise exception 'Ledger not found';
  end if;

  select public.ledger_counterparty(p_ledger_id, v_actor), currency
  into v_counterparty, v_currency
  from public.ledgers
  where id = p_ledger_id;

  insert into public.transactions (
    ledger_id,
    from_user_id,
    to_user_id,
    amount_minor,
    currency,
    note,
    occurred_at,
    status,
    created_by,
    idempotency_key
  )
  values (
    p_ledger_id,
    case when p_direction = 'GAVE' then v_actor else v_counterparty end,
    case when p_direction = 'GAVE' then v_counterparty else v_actor end,
    p_amount_minor,
    v_currency,
    nullif(trim(p_note), ''),
    coalesce(p_occurred_at, now()),
    'PENDING',
    v_actor,
    p_idempotency_key
  )
  on conflict (ledger_id, created_by, idempotency_key) do update set idempotency_key = excluded.idempotency_key
  returning id into v_transaction_id;

  insert into public.audit_events (actor_user_id, ledger_id, transaction_id, event_type)
  values (v_actor, p_ledger_id, v_transaction_id, 'transaction.created');

  return v_transaction_id;
end;
$$;

create or replace function public.confirm_transaction(p_transaction_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_tx public.transactions%rowtype;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;

  if v_tx.id is null or not public.is_ledger_member(v_tx.ledger_id, v_actor) then
    raise exception 'Transaction not found';
  end if;

  if v_tx.created_by = v_actor then
    raise exception 'Creator cannot confirm their own entry';
  end if;

  if v_tx.status <> 'PENDING' then
    return v_tx.id;
  end if;

  update public.transactions
  set status = 'CONFIRMED',
      confirmed_by = v_actor,
      confirmed_at = now()
  where id = p_transaction_id;

  insert into public.audit_events (actor_user_id, ledger_id, transaction_id, event_type)
  values (v_actor, v_tx.ledger_id, v_tx.id, 'transaction.confirmed');

  return v_tx.id;
end;
$$;

create or replace function public.reject_transaction(p_transaction_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_tx public.transactions%rowtype;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;

  if v_tx.id is null or not public.is_ledger_member(v_tx.ledger_id, v_actor) then
    raise exception 'Transaction not found';
  end if;

  if v_tx.created_by = v_actor then
    raise exception 'Creator cannot reject their own entry';
  end if;

  if v_tx.status <> 'PENDING' then
    return v_tx.id;
  end if;

  update public.transactions set status = 'REJECTED' where id = p_transaction_id;

  insert into public.audit_events (actor_user_id, ledger_id, transaction_id, event_type)
  values (v_actor, v_tx.ledger_id, v_tx.id, 'transaction.rejected');

  return v_tx.id;
end;
$$;

create or replace function public.cancel_transaction(p_transaction_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_tx public.transactions%rowtype;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;

  if v_tx.id is null or not public.is_ledger_member(v_tx.ledger_id, v_actor) then
    raise exception 'Transaction not found';
  end if;

  if v_tx.created_by <> v_actor then
    raise exception 'Only creator can cancel';
  end if;

  if v_tx.status <> 'PENDING' then
    return v_tx.id;
  end if;

  update public.transactions set status = 'CANCELLED' where id = p_transaction_id;

  insert into public.audit_events (actor_user_id, ledger_id, transaction_id, event_type)
  values (v_actor, v_tx.ledger_id, v_tx.id, 'transaction.cancelled');

  return v_tx.id;
end;
$$;

create or replace function public.reverse_transaction(
  p_transaction_id uuid,
  p_idempotency_key text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_tx public.transactions%rowtype;
  v_reversal_id uuid;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;

  if v_tx.id is null or not public.is_ledger_member(v_tx.ledger_id, v_actor) then
    raise exception 'Transaction not found';
  end if;

  if v_tx.status <> 'CONFIRMED' then
    raise exception 'Only confirmed entries can be reversed';
  end if;

  if exists (select 1 from public.transactions where reversal_of_id = v_tx.id) then
    raise exception 'Transaction has already been reversed';
  end if;

  insert into public.transactions (
    ledger_id,
    from_user_id,
    to_user_id,
    amount_minor,
    currency,
    note,
    occurred_at,
    status,
    created_by,
    reversal_of_id,
    idempotency_key
  )
  values (
    v_tx.ledger_id,
    v_tx.to_user_id,
    v_tx.from_user_id,
    v_tx.amount_minor,
    v_tx.currency,
    coalesce(nullif(trim(p_note), ''), 'Correction reversal'),
    now(),
    'PENDING',
    v_actor,
    v_tx.id,
    p_idempotency_key
  )
  on conflict (ledger_id, created_by, idempotency_key) do update set idempotency_key = excluded.idempotency_key
  returning id into v_reversal_id;

  insert into public.audit_events (actor_user_id, ledger_id, transaction_id, event_type, safe_metadata)
  values (v_actor, v_tx.ledger_id, v_reversal_id, 'transaction.reversal_created', jsonb_build_object('reversal_of_id', v_tx.id));

  return v_reversal_id;
end;
$$;

create or replace function public.request_account_deletion()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  update public.profiles
  set deletion_requested_at = coalesce(deletion_requested_at, now())
  where id = v_actor;

  insert into public.audit_events (actor_user_id, event_type)
  values (v_actor, 'account.deletion_requested');
end;
$$;

revoke all on public.profiles from anon;
revoke all on public.ledgers from anon;
revoke all on public.ledger_members from anon;
revoke all on public.transactions from anon;
revoke all on public.invites from anon;
revoke all on public.audit_events from anon;

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.ledgers, public.ledger_members, public.transactions, public.invites, public.audit_events to authenticated;
grant execute on function public.create_invite(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.create_transaction(uuid, text, bigint, text, text, timestamptz) to authenticated;
grant execute on function public.confirm_transaction(uuid) to authenticated;
grant execute on function public.reject_transaction(uuid) to authenticated;
grant execute on function public.cancel_transaction(uuid) to authenticated;
grant execute on function public.reverse_transaction(uuid, text, text) to authenticated;
grant execute on function public.get_ledger_detail(uuid) to authenticated;
grant execute on function public.request_account_deletion() to authenticated;
