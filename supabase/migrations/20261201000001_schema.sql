create extension if not exists pgcrypto with schema extensions;

create type public.plan_tier as enum ('free', 'pro', 'business');
create type public.member_role as enum ('owner', 'admin', 'member');
create type public.workspace_status as enum ('active', 'suspended');
create type public.mailbox_provider as enum ('forwarding', 'gmail', 'outlook');
create type public.mailbox_status as enum ('active', 'paused', 'needs_attention');
create type public.email_status as enum ('new', 'processing', 'needs_review', 'routed', 'done', 'failed');
create type public.urgency as enum ('low', 'normal', 'high');
create type public.sentiment as enum ('positive', 'neutral', 'negative');
create type public.classification_source as enum ('ai', 'rules', 'manual');
create type public.execution_status as enum ('queued', 'running', 'succeeded', 'failed', 'dead');
create type public.step_status as enum ('ok', 'skipped', 'error');
create type public.draft_status as enum ('pending_approval', 'approved', 'sent', 'rejected', 'failed');
create type public.task_status as enum ('open', 'done');
create type public.destination_kind as enum ('slack', 'webhook');

create table public.plan_limits (
  plan public.plan_tier primary key,
  price_monthly_cents integer not null,
  seats integer,
  mailboxes integer,
  emails_per_month integer,
  rules integer,
  ai_calls_per_month integer,
  has_outbound_integrations boolean not null default false,
  has_auto_send boolean not null default false
);
insert into public.plan_limits values
  ('free',     0,     1,  1,  300,   5,    100,   false, false),
  ('pro',      3900,  5,  3,  5000,  50,   5000,  true,  false),
  ('business', 12900, 20, 15, 50000, null, 50000, true,  true);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  owner_id uuid not null references auth.users (id) on delete restrict,
  plan public.plan_tier not null default 'free' references public.plan_limits (plan),
  status public.workspace_status not null default 'active',
  is_demo boolean not null default false,
  review_threshold numeric(3, 2) not null default 0.60 check (review_threshold between 0 and 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workspaces_owner_idx on public.workspaces (owner_id);

create table public.memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  constraint memberships_user_id_profiles_fkey foreign key (user_id) references public.profiles (id) on delete cascade
);
create index memberships_user_idx on public.memberships (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and email = lower(email)),
  role public.member_role not null default 'member' check (role <> 'owner'),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invitations_pending_idx on public.invitations (workspace_id, email) where accepted_at is null;

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  notify_email text check (notify_email is null or notify_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, name)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 400),
  keywords text[] not null default '{}' check (cardinality(keywords) <= 40),
  color text not null default '#64748B' check (color ~ '^#[0-9a-fA-F]{6}$'),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, key)
);

create table public.destinations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind public.destination_kind not null,
  name text not null check (char_length(name) between 1 and 80),
  url_hint text not null check (char_length(url_hint) <= 120),
  url_ciphertext text not null,
  secret_ciphertext text,
  is_active boolean not null default true,
  last_success_at timestamptz,
  last_error text check (char_length(last_error) <= 1000),
  created_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.mailboxes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  provider public.mailbox_provider not null default 'forwarding',
  address text check (char_length(address) <= 254),
  inbound_token_hash text unique,
  -- OAuth providers: encrypted token bundle (src/lib/crypto.ts). Never selectable by users.
  oauth_ciphertext text,
  sync_cursor text,
  status public.mailbox_status not null default 'active',
  last_received_at timestamptz,
  last_error text check (char_length(last_error) <= 1000),
  created_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.emails (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  mailbox_id uuid not null,
  message_id text not null check (char_length(message_id) between 1 and 500),
  thread_key text check (char_length(thread_key) <= 500),
  from_address text not null check (char_length(from_address) <= 254),
  from_name text not null default '' check (char_length(from_name) <= 200),
  to_addresses text[] not null default '{}',
  subject text not null default '' check (char_length(subject) <= 1000),
  body_text text not null default '' check (char_length(body_text) <= 100000),
  received_at timestamptz not null default now(),
  status public.email_status not null default 'new',
  category_id uuid,
  confidence numeric(3, 2) check (confidence between 0 and 1),
  classification_source public.classification_source,
  urgency public.urgency,
  sentiment public.sentiment,
  summary text check (char_length(summary) <= 1000),
  extracted jsonb not null default '{}',
  department_id uuid,
  assigned_to uuid references public.profiles (id) on delete set null,
  tags text[] not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  -- Idempotent ingestion: the same message delivered twice is stored once.
  unique (mailbox_id, message_id),
  foreign key (workspace_id, mailbox_id) references public.mailboxes (workspace_id, id) on delete cascade,
  foreign key (workspace_id, category_id) references public.categories (workspace_id, id) on delete set null (category_id),
  foreign key (workspace_id, department_id) references public.departments (workspace_id, id) on delete set null (department_id)
);
create index emails_ws_received_idx on public.emails (workspace_id, received_at desc);
create index emails_ws_status_idx on public.emails (workspace_id, status);
create index emails_ws_department_idx on public.emails (workspace_id, department_id, status);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  email_id uuid not null,
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text not null check (char_length(mime_type) <= 120),
  size_bytes integer not null check (size_bytes between 0 and 26214400),
  kind text not null default 'other' check (kind in ('pdf', 'spreadsheet', 'image', 'text', 'other')),
  storage_path text,
  extracted_text text check (char_length(extracted_text) <= 50000),
  extracted jsonb not null default '{}',
  extraction_error text check (char_length(extraction_error) <= 500),
  created_at timestamptz not null default now(),
  foreign key (workspace_id, email_id) references public.emails (workspace_id, id) on delete cascade
);
create index attachments_email_idx on public.attachments (email_id);

create table public.rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  is_enabled boolean not null default true,
  priority integer not null default 100 check (priority between 0 and 10000),
  match text not null default 'all' check (match in ('all', 'any')),
  conditions jsonb not null default '[]' check (jsonb_typeof(conditions) = 'array' and jsonb_array_length(conditions) <= 20),
  actions jsonb not null default '[]' check (jsonb_typeof(actions) = 'array' and jsonb_array_length(actions) between 1 and 10),
  stop_processing boolean not null default false,
  allow_auto_send boolean not null default false,
  run_count integer not null default 0,
  last_matched_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rules_ws_priority_idx on public.rules (workspace_id, priority);

create table public.executions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email_id uuid,
  trigger text not null check (trigger in ('email.received', 'manual.rerun')),
  idempotency_key text not null unique check (char_length(idempotency_key) <= 200),
  status public.execution_status not null default 'queued',
  attempts integer not null default 0,
  max_attempts integer not null default 3 check (max_attempts between 1 and 20),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  duration_ms integer,
  error text check (char_length(error) <= 2000),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (workspace_id, email_id) references public.emails (workspace_id, id) on delete cascade
);
create index executions_due_idx on public.executions (next_attempt_at) where status in ('queued', 'failed');
create index executions_ws_idx on public.executions (workspace_id, created_at desc);

create table public.execution_steps (
  id bigint generated always as identity primary key,
  execution_id uuid not null references public.executions (id) on delete cascade,
  workspace_id uuid not null,
  attempt integer not null,
  step_key text not null check (char_length(step_key) <= 200),
  kind text not null check (kind in ('extract', 'classify', 'rule', 'action', 'finalize')),
  name text not null check (char_length(name) <= 200),
  status public.step_status not null,
  message text not null default '' check (char_length(message) <= 2000),
  detail jsonb not null default '{}',
  duration_ms integer not null default 0,
  created_at timestamptz not null default clock_timestamp()
);
create index execution_steps_exec_idx on public.execution_steps (execution_id, id);
create unique index execution_steps_ok_once on public.execution_steps (execution_id, step_key) where status = 'ok';

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  email_id uuid,
  department_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  due_at timestamptz,
  status public.task_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (workspace_id, email_id) references public.emails (workspace_id, id) on delete cascade,
  foreign key (workspace_id, department_id) references public.departments (workspace_id, id) on delete set null (department_id)
);
create index tasks_ws_status_idx on public.tasks (workspace_id, status, due_at);

create table public.reply_drafts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  email_id uuid not null,
  body text not null check (char_length(body) between 1 and 10000),
  status public.draft_status not null default 'pending_approval',
  source text not null default 'ai' check (source in ('ai', 'template', 'manual')),
  rule_id uuid references public.rules (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  sent_at timestamptz,
  error text check (char_length(error) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, email_id) references public.emails (workspace_id, id) on delete cascade
);
create index drafts_ws_status_idx on public.reply_drafts (workspace_id, status);

create table public.usage_counters (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  period date not null,
  emails integer not null default 0,
  ai_calls integer not null default 0,
  ai_input_tokens bigint not null default 0,
  ai_output_tokens bigint not null default 0,
  primary key (workspace_id, period)
);

create table public.subscriptions (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'inactive',
  price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.activity_log (
  id bigint generated always as identity primary key,
  workspace_id uuid references public.workspaces (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) <= 80),
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_ws_idx on public.activity_log (workspace_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch_workspaces before update on public.workspaces for each row execute function public.touch_updated_at();
create trigger touch_emails before update on public.emails for each row execute function public.touch_updated_at();
create trigger touch_rules before update on public.rules for each row execute function public.touch_updated_at();
create trigger touch_drafts before update on public.reply_drafts for each row execute function public.touch_updated_at();

create or replace function public.enforce_seat_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cap integer; used integer;
begin
  select pl.seats into cap from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = new.workspace_id for update of w;
  if cap is null then return new; end if;
  select count(*) into used from public.memberships where workspace_id = new.workspace_id;
  if used >= cap then raise exception 'seat limit reached for this plan' using errcode = 'P0001', hint = 'upgrade_required'; end if;
  return new;
end;
$$;
create trigger memberships_seat_limit before insert on public.memberships for each row execute function public.enforce_seat_limit();

create or replace function public.protect_owner_membership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.workspaces where id = old.workspace_id and owner_id = old.user_id) then
    if tg_op = 'DELETE' or new.role <> 'owner' then
      raise exception 'the workspace owner cannot be removed or demoted' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;
create trigger memberships_protect_owner before update or delete on public.memberships for each row execute function public.protect_owner_membership();

create or replace function public.enforce_mailbox_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cap integer; used integer;
begin
  select pl.mailboxes into cap from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = new.workspace_id for update of w;
  if cap is null then return new; end if;
  select count(*) into used from public.mailboxes where workspace_id = new.workspace_id;
  if used >= cap then raise exception 'mailbox limit reached for this plan' using errcode = 'P0001', hint = 'upgrade_required'; end if;
  return new;
end;
$$;
create trigger mailboxes_limit before insert on public.mailboxes for each row execute function public.enforce_mailbox_limit();

create or replace function public.enforce_rule_limits()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cap integer; used integer; can_auto boolean;
begin
  select pl.rules, pl.has_auto_send into cap, can_auto
    from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = new.workspace_id;
  if tg_op = 'INSERT' and cap is not null then
    select count(*) into used from public.rules where workspace_id = new.workspace_id;
    if used >= cap then raise exception 'rule limit reached for this plan' using errcode = 'P0001', hint = 'upgrade_required'; end if;
  end if;
  if new.allow_auto_send and not can_auto then
    raise exception 'sending replies without approval is available on the Business plan' using errcode = 'P0001', hint = 'upgrade_required';
  end if;
  if exists (select 1 from jsonb_array_elements(new.actions) a where a ->> 'type' = 'auto_reply') and not new.allow_auto_send then
    raise exception 'auto-reply actions need "allow sending without approval" switched on for the rule' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger rules_limits before insert or update on public.rules for each row execute function public.enforce_rule_limits();
