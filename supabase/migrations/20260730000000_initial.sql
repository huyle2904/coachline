create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.learner_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  github_user_id text not null unique,
  display_name text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.learner_preferences (
  learner_id uuid primary key references public.learner_profiles(id) on delete cascade,
  coaching_mode text not null default 'on' check (coaching_mode in ('off', 'on', 'always')),
  coaching_depth text not null default 'balanced' check (coaching_depth in ('vocabulary', 'balanced', 'full')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.agent_tokens (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.learner_profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  token_hint text not null check (char_length(token_hint) between 4 and 24),
  scopes text[] not null default array['context:read', 'learning:write']::text[],
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  rate_window_started_at timestamptz,
  rate_window_count integer not null default 0 check (rate_window_count between 0 and 60),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (scopes <@ array['context:read', 'learning:write']::text[])
);

create table if not exists public.learning_items (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.learner_profiles(id) on delete cascade,
  category text not null check (category in ('vocabulary', 'grammar', 'technical_concept')),
  focus_type text,
  normalized_key_hash text not null check (normalized_key_hash ~ '^[a-f0-9]{64}$'),
  source_excerpt text,
  displayed_line text,
  answer text,
  explanation_vi text,
  example_en text,
  technical_term text,
  technical_meaning_vi text,
  technical_when_to_use_vi text,
  encounter_count integer not null default 1 check (encounter_count > 0),
  first_seen_at timestamptz not null default timezone('utc', now()),
  last_seen_at timestamptz not null default timezone('utc', now()),
  status text not null default 'active' check (status in ('active', 'suppressed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (learner_id, category, normalized_key_hash),
  check (
    status = 'suppressed'
    or (focus_type is not null and focus_type in ('spelling', 'word_choice', 'new_phrase', 'grammar', 'sentence_rewrite', 'technical_term'))
  ),
  check (status = 'suppressed' or (source_excerpt is not null and char_length(source_excerpt) between 1 and 500)),
  check (status = 'suppressed' or (displayed_line is not null and char_length(displayed_line) between 1 and 500)),
  check (status = 'suppressed' or (answer is not null and char_length(answer) between 1 and 500)),
  check (status = 'suppressed' or (explanation_vi is not null and char_length(explanation_vi) between 1 and 1000)),
  check (status = 'suppressed' or (example_en is not null and char_length(example_en) between 1 and 500)),
  check (
    status = 'suppressed'
    or (category = 'technical_concept' and focus_type = 'technical_term')
    or category <> 'technical_concept'
  ),
  check (
    status = 'suppressed'
    or (category = 'technical_concept'
      and technical_term is not null
      and technical_meaning_vi is not null
      and technical_when_to_use_vi is not null)
    or category <> 'technical_concept'
  )
);

create table if not exists public.learning_events (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.learner_profiles(id) on delete cascade,
  learning_item_id uuid not null references public.learning_items(id) on delete cascade,
  idempotency_key text not null check (char_length(trim(idempotency_key)) between 1 and 200),
  agent_kind text not null check (agent_kind in ('codex', 'claude_code', 'opencode')),
  coaching_depth text not null check (coaching_depth in ('vocabulary', 'balanced', 'full')),
  source_excerpt text not null check (char_length(source_excerpt) between 1 and 500),
  displayed_line text not null check (char_length(displayed_line) between 1 and 500),
  created_at timestamptz not null default timezone('utc', now()),
  unique (learner_id, idempotency_key)
);

create index if not exists learning_items_recent_idx
  on public.learning_items (learner_id, last_seen_at desc)
  where status = 'active';

create index if not exists learning_events_item_idx
  on public.learning_events (learner_id, learning_item_id, created_at desc);

drop trigger if exists learner_profiles_set_updated_at on public.learner_profiles;
create trigger learner_profiles_set_updated_at
before update on public.learner_profiles
for each row execute function public.set_updated_at();

drop trigger if exists learner_preferences_set_updated_at on public.learner_preferences;
create trigger learner_preferences_set_updated_at
before update on public.learner_preferences
for each row execute function public.set_updated_at();

drop trigger if exists agent_tokens_set_updated_at on public.agent_tokens;
create trigger agent_tokens_set_updated_at
before update on public.agent_tokens
for each row execute function public.set_updated_at();

drop trigger if exists learning_items_set_updated_at on public.learning_items;
create trigger learning_items_set_updated_at
before update on public.learning_items
for each row execute function public.set_updated_at();

alter table public.learner_profiles enable row level security;
alter table public.learner_preferences enable row level security;
alter table public.agent_tokens enable row level security;
alter table public.learning_items enable row level security;
alter table public.learning_events enable row level security;

create policy learner_profiles_select_own
  on public.learner_profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy learner_preferences_select_own
  on public.learner_preferences for select
  to authenticated
  using (learner_id = (select auth.uid()));

create policy learner_preferences_update_own
  on public.learner_preferences for update
  to authenticated
  using (learner_id = (select auth.uid()))
  with check (learner_id = (select auth.uid()));

create policy agent_tokens_select_own
  on public.agent_tokens for select
  to authenticated
  using (learner_id = (select auth.uid()));

create policy learning_items_select_own
  on public.learning_items for select
  to authenticated
  using (learner_id = (select auth.uid()));

create policy learning_events_select_own
  on public.learning_events for select
  to authenticated
  using (learner_id = (select auth.uid()));

create or replace function public.record_learning_event(
  p_learner_id uuid,
  p_idempotency_key text,
  p_agent_kind text,
  p_coaching_depth text,
  p_category text,
  p_focus_type text,
  p_normalized_key_hash text,
  p_source_excerpt text,
  p_displayed_line text,
  p_answer text,
  p_explanation_vi text,
  p_example_en text,
  p_technical_term text default null,
  p_technical_meaning_vi text default null,
  p_technical_when_to_use_vi text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_event public.learning_events;
  item public.learning_items;
  event public.learning_events;
  now_utc timestamptz := timezone('utc', now());
begin
  perform pg_advisory_xact_lock(hashtextextended(p_learner_id::text || ':' || p_idempotency_key, 0));

  select * into existing_event
  from public.learning_events
  where learner_id = p_learner_id and idempotency_key = p_idempotency_key;

  if existing_event.id is not null then
    select * into item
    from public.learning_items
    where id = existing_event.learning_item_id;
    return jsonb_build_object(
      'duplicate', true,
      'item', to_jsonb(item),
      'event', to_jsonb(existing_event)
    );
  end if;

  select * into item
  from public.learning_items
  where learner_id = p_learner_id
    and category = p_category
    and normalized_key_hash = p_normalized_key_hash
  for update;

  if item.id is not null and item.status = 'suppressed' then
    return jsonb_build_object('suppressed', true);
  end if;

  if item.id is null then
    insert into public.learning_items (
      learner_id, category, focus_type, normalized_key_hash, source_excerpt,
      displayed_line, answer, explanation_vi, example_en, technical_term,
      technical_meaning_vi, technical_when_to_use_vi, encounter_count,
      first_seen_at, last_seen_at, status
    ) values (
      p_learner_id, p_category, p_focus_type, p_normalized_key_hash, p_source_excerpt,
      p_displayed_line, p_answer, p_explanation_vi, p_example_en, p_technical_term,
      p_technical_meaning_vi, p_technical_when_to_use_vi, 1,
      now_utc, now_utc, 'active'
    ) returning * into item;
  else
    update public.learning_items
    set source_excerpt = p_source_excerpt,
        displayed_line = p_displayed_line,
        answer = p_answer,
        explanation_vi = p_explanation_vi,
        example_en = p_example_en,
        technical_term = coalesce(p_technical_term, technical_term),
        technical_meaning_vi = coalesce(p_technical_meaning_vi, technical_meaning_vi),
        technical_when_to_use_vi = coalesce(p_technical_when_to_use_vi, technical_when_to_use_vi),
        encounter_count = encounter_count + 1,
        last_seen_at = now_utc
    where id = item.id
    returning * into item;
  end if;

  insert into public.learning_events (
    learner_id, learning_item_id, idempotency_key, agent_kind, coaching_depth,
    source_excerpt, displayed_line, created_at
  ) values (
    p_learner_id, item.id, p_idempotency_key, p_agent_kind, p_coaching_depth,
    p_source_excerpt, p_displayed_line, now_utc
  ) returning * into event;

  return jsonb_build_object(
    'item', to_jsonb(item),
    'event', to_jsonb(event)
  );
end;
$$;

revoke all on function public.record_learning_event(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.record_learning_event(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text
) to service_role;

create or replace function public.suppress_learning_item(
  p_learner_id uuid,
  p_item_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  changed_id uuid;
begin
  update public.learning_items
  set status = 'suppressed',
      focus_type = null,
      source_excerpt = null,
      displayed_line = null,
      answer = null,
      explanation_vi = null,
      example_en = null,
      technical_term = null,
      technical_meaning_vi = null,
      technical_when_to_use_vi = null
  where learner_id = p_learner_id and id = p_item_id and status = 'active'
  returning id into changed_id;

  if changed_id is null then
    return false;
  end if;

  delete from public.learning_events
  where learner_id = p_learner_id and learning_item_id = p_item_id;
  return true;
end;
$$;

revoke all on function public.suppress_learning_item(uuid, uuid) from public, anon, authenticated;
grant execute on function public.suppress_learning_item(uuid, uuid) to service_role;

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
  retry_after integer;
begin
  select * into token from public.agent_tokens where id = p_token_id for update;
  if token.id is null or token.revoked_at is not null or (token.expires_at is not null and token.expires_at <= now_utc) then
    return jsonb_build_object('allowed', false, 'retryAfterSeconds', 0);
  end if;

  if token.rate_window_started_at is null or token.rate_window_started_at + interval '1 minute' <= now_utc then
    update public.agent_tokens
    set rate_window_started_at = now_utc, rate_window_count = 1
    where id = p_token_id;
    return jsonb_build_object('allowed', true, 'retryAfterSeconds', 0);
  end if;

  if token.rate_window_count >= 60 then
    retry_after := greatest(1, ceil(extract(epoch from (token.rate_window_started_at + interval '1 minute' - now_utc)) / 1)::integer);
    return jsonb_build_object('allowed', false, 'retryAfterSeconds', retry_after);
  end if;

  update public.agent_tokens
  set rate_window_count = rate_window_count + 1
  where id = p_token_id;
  return jsonb_build_object('allowed', true, 'retryAfterSeconds', 0);
end;
$$;

revoke all on function public.consume_agent_token_write(uuid) from public, anon, authenticated;
grant execute on function public.consume_agent_token_write(uuid) to service_role;

comment on table public.learner_profiles is
  'Created by the allowlisted GitHub OAuth callback. The application enforces ALLOWED_GITHUB_USER_IDS before inserting a row.';

comment on table public.agent_tokens is
  'Token hashes are written and mutated by trusted server code. Browser clients can only list their own safe token metadata.';

comment on table public.learning_events is
  'Learning ingestion is server-only. Browser access is read-only and account-scoped.';
