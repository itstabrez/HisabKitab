create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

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
