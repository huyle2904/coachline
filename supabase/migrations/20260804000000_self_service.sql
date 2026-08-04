alter table public.agent_tokens
  add column if not exists installation_id uuid,
  add column if not exists device_name text,
  add column if not exists agent_kinds text[];

create table if not exists public.agent_pairings (
  id uuid primary key default gen_random_uuid(),
  device_code_hash text not null unique check (device_code_hash ~ '^[a-f0-9]{64}$'),
  user_code text not null unique check (user_code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  learner_id uuid references public.learner_profiles(id) on delete cascade,
  installation_id uuid not null,
  device_name text not null check (char_length(trim(device_name)) between 1 and 100),
  agent_kinds text[] not null check (agent_kinds <@ array['codex', 'claude_code', 'opencode']::text[]),
  scope text not null check (scope in ('global', 'project')),
  requester_hash text not null check (requester_hash ~ '^[a-f0-9]{64}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied', 'consumed')),
  expires_at timestamptz not null,
  approved_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists agent_pairings_requester_idx
  on public.agent_pairings (requester_hash, created_at desc);

create index if not exists agent_pairings_expiry_idx
  on public.agent_pairings (expires_at)
  where status in ('pending', 'approved');

create table if not exists public.learner_monthly_usage (
  learner_id uuid not null references public.learner_profiles(id) on delete cascade,
  period_start date not null,
  write_count integer not null default 0 check (write_count >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (learner_id, period_start)
);

alter table public.agent_pairings enable row level security;
alter table public.learner_monthly_usage enable row level security;

create or replace function public.consume_agent_token_write(
  p_token_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  token public.agent_tokens;
  now_utc timestamptz := timezone('utc', now());
  current_period_start date := date_trunc('month', timezone('utc', now()))::date;
  usage_count integer;
  retry_after integer;
begin
  select * into token
  from public.agent_tokens
  where id = p_token_id
  for update;

  if token.id is null or token.revoked_at is not null or (token.expires_at is not null and token.expires_at <= now_utc) then
    return jsonb_build_object('allowed', false, 'reason', 'invalid_token', 'retryAfterSeconds', 0);
  end if;

  insert into public.learner_monthly_usage (learner_id, period_start, write_count)
  values (token.learner_id, current_period_start, 0)
  on conflict (learner_id, period_start) do nothing;

  select write_count into usage_count
  from public.learner_monthly_usage
  where learner_id = token.learner_id and learner_monthly_usage.period_start = current_period_start
  for update;

  if usage_count >= 1000 then
    retry_after := greatest(1, ceil(extract(epoch from ((current_period_start + interval '1 month') - now_utc)) / 1)::integer);
    return jsonb_build_object('allowed', false, 'reason', 'monthly_quota', 'retryAfterSeconds', retry_after);
  end if;

  if token.rate_window_started_at is null or token.rate_window_started_at + interval '1 minute' <= now_utc then
    update public.agent_tokens
    set rate_window_started_at = now_utc,
        rate_window_count = 1,
        last_used_at = now_utc
    where id = token.id;
  elsif token.rate_window_count >= 60 then
    retry_after := greatest(1, ceil(extract(epoch from (token.rate_window_started_at + interval '1 minute' - now_utc)) / 1)::integer);
    return jsonb_build_object('allowed', false, 'reason', 'rate_limit', 'retryAfterSeconds', retry_after);
  else
    update public.agent_tokens
    set rate_window_count = rate_window_count + 1,
        last_used_at = now_utc
    where id = token.id;
  end if;

  update public.learner_monthly_usage
  set write_count = write_count + 1,
      updated_at = now_utc
  where learner_id = token.learner_id and learner_monthly_usage.period_start = current_period_start;

  return jsonb_build_object('allowed', true, 'reason', 'ok', 'retryAfterSeconds', 0);
end;
$$;

revoke all on function public.consume_agent_token_write(uuid) from public, anon, authenticated;
grant execute on function public.consume_agent_token_write(uuid) to service_role;

create or replace function public.exchange_agent_pairing(
  p_device_code_hash text,
  p_token_id uuid,
  p_token_hash text,
  p_token_hint text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  pairing public.agent_pairings;
  active_count integer;
  now_utc timestamptz := timezone('utc', now());
begin
  select * into pairing
  from public.agent_pairings
  where device_code_hash = p_device_code_hash
  for update;

  if pairing.id is null then
    return jsonb_build_object('status', 'invalid');
  end if;

  if pairing.status = 'consumed' then
    return jsonb_build_object('status', 'consumed');
  end if;

  if pairing.expires_at <= now_utc then
    update public.agent_pairings
    set status = 'denied'
    where id = pairing.id and status in ('pending', 'approved');
    return jsonb_build_object('status', 'expired');
  end if;

  if pairing.status = 'denied' then
    return jsonb_build_object('status', 'denied');
  end if;

  if pairing.status <> 'approved' or pairing.learner_id is null then
    return jsonb_build_object('status', 'pending');
  end if;

  select count(*) into active_count
  from public.agent_tokens
  where learner_id = pairing.learner_id
    and revoked_at is null
    and (installation_id is null or installation_id <> pairing.installation_id);

  if active_count >= 5 then
    return jsonb_build_object('status', 'token_quota');
  end if;

  update public.agent_tokens
  set revoked_at = now_utc,
      updated_at = now_utc
  where learner_id = pairing.learner_id
    and installation_id = pairing.installation_id
    and revoked_at is null;

  insert into public.agent_tokens (
    id, learner_id, name, token_hash, token_hint, scopes,
    installation_id, device_name, agent_kinds, created_at, updated_at
  ) values (
    p_token_id, pairing.learner_id, pairing.device_name, p_token_hash, p_token_hint,
    array['context:read', 'learning:write']::text[], pairing.installation_id,
    pairing.device_name, pairing.agent_kinds, now_utc, now_utc
  );

  update public.agent_pairings
  set status = 'consumed',
      consumed_at = now_utc
  where id = pairing.id;

  return jsonb_build_object(
    'status', 'issued',
    'learnerId', pairing.learner_id,
    'tokenId', p_token_id
  );
end;
$$;

revoke all on function public.exchange_agent_pairing(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.exchange_agent_pairing(text, uuid, text, text) to service_role;

comment on table public.agent_pairings is
  'Short-lived browser authorization records used to connect a Coding Agent without manually copying a token.';

comment on table public.learner_monthly_usage is
  'Monthly per-learner MCP write quota for the public free beta.';
