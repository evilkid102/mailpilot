create or replace function public.is_workspace_member(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m join public.workspaces w on w.id = m.workspace_id
     where m.workspace_id = ws and m.user_id = auth.uid() and w.status = 'active'
  );
$$;

create or replace function public.has_workspace_role(ws uuid, roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m join public.workspaces w on w.id = m.workspace_id
     where m.workspace_id = ws and m.user_id = auth.uid() and m.role = any (roles) and w.status = 'active'
  );
$$;

create or replace function public.is_manager(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_workspace_role(ws, array['owner', 'admin']::public.member_role[]);
$$;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_platform_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.shares_workspace_with(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships a join public.memberships b on a.workspace_id = b.workspace_id where a.user_id = auth.uid() and b.user_id = other);
$$;

create or replace function public.is_service_role()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.role(), '') = 'service_role';
$$;

do $$
declare t text;
begin
  foreach t in array array['plan_limits','profiles','workspaces','memberships','invitations','departments','categories','destinations','mailboxes','emails','attachments','rules','executions','execution_steps','tasks','reply_drafts','usage_counters','subscriptions','activity_log']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

create policy plan_limits_read on public.plan_limits for select using (true);

create policy profiles_select on public.profiles for select using (id = auth.uid() or public.shares_workspace_with(id) or public.is_platform_admin());
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name) on public.profiles to authenticated;

create policy workspaces_select on public.workspaces for select using (public.is_workspace_member(id) or public.is_platform_admin());
create policy workspaces_update on public.workspaces for update using (public.is_manager(id)) with check (public.is_manager(id));
create policy workspaces_delete on public.workspaces for delete using (owner_id = auth.uid() and not is_demo);
revoke update on public.workspaces from authenticated, anon;
grant update (name, review_threshold) on public.workspaces to authenticated;

create policy memberships_select on public.memberships for select using (public.is_workspace_member(workspace_id) or public.is_platform_admin());
create policy memberships_update on public.memberships for update
  using (public.has_workspace_role(workspace_id, array['owner']::public.member_role[]) or (public.has_workspace_role(workspace_id, array['admin']::public.member_role[]) and role <> 'owner'))
  with check (public.has_workspace_role(workspace_id, array['owner']::public.member_role[]) or (public.has_workspace_role(workspace_id, array['admin']::public.member_role[]) and role <> 'owner'));
create policy memberships_delete on public.memberships for delete
  using (user_id = auth.uid() or public.has_workspace_role(workspace_id, array['owner']::public.member_role[]) or (public.has_workspace_role(workspace_id, array['admin']::public.member_role[]) and role <> 'owner'));
revoke update on public.memberships from authenticated, anon;
grant update (role) on public.memberships to authenticated;

create policy invitations_manage on public.invitations for all using (public.is_manager(workspace_id)) with check (public.is_manager(workspace_id));

do $$
declare t text;
begin
  foreach t in array array['departments','categories','rules']
  loop
    execute format('create policy %I on public.%I for select using (public.is_workspace_member(workspace_id))', t || '_select', t);
    execute format('create policy %I on public.%I for insert with check (public.is_manager(workspace_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update using (public.is_manager(workspace_id)) with check (public.is_manager(workspace_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete using (public.is_manager(workspace_id))', t || '_delete', t);
  end loop;
end;
$$;
revoke update on public.rules from authenticated, anon;
grant update (name, is_enabled, priority, match, conditions, actions, stop_processing, allow_auto_send) on public.rules to authenticated;

-- Secrets (destination URLs/signing secrets, mailbox OAuth tokens) are writable by managers, never readable.
create policy destinations_select on public.destinations for select using (public.is_workspace_member(workspace_id));
create policy destinations_insert on public.destinations for insert with check (public.is_manager(workspace_id));
create policy destinations_update on public.destinations for update using (public.is_manager(workspace_id)) with check (public.is_manager(workspace_id));
create policy destinations_delete on public.destinations for delete using (public.is_manager(workspace_id));
revoke select, update on public.destinations from authenticated, anon;
grant select (id, workspace_id, kind, name, url_hint, is_active, last_success_at, last_error, created_at) on public.destinations to authenticated;
grant update (name, is_active) on public.destinations to authenticated;

create policy mailboxes_select on public.mailboxes for select using (public.is_workspace_member(workspace_id));
create policy mailboxes_insert on public.mailboxes for insert with check (public.is_manager(workspace_id));
create policy mailboxes_update on public.mailboxes for update using (public.is_manager(workspace_id)) with check (public.is_manager(workspace_id));
create policy mailboxes_delete on public.mailboxes for delete using (public.is_manager(workspace_id));
revoke select, update on public.mailboxes from authenticated, anon;
grant select (id, workspace_id, name, provider, address, status, last_received_at, last_error, created_at) on public.mailboxes to authenticated;
grant update (name, status) on public.mailboxes to authenticated;

-- Emails arrive through the service-role ingestion path only; people triage them.
create policy emails_select on public.emails for select using (public.is_workspace_member(workspace_id));
create policy emails_update on public.emails for update using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
revoke update on public.emails from authenticated, anon;
grant update (status, category_id, department_id, assigned_to, tags, urgency, classification_source) on public.emails to authenticated;

create policy attachments_select on public.attachments for select using (public.is_workspace_member(workspace_id));
create policy executions_select on public.executions for select using (public.is_workspace_member(workspace_id));
create policy steps_select on public.execution_steps for select using (public.is_workspace_member(workspace_id));

create policy tasks_select on public.tasks for select using (public.is_workspace_member(workspace_id));
create policy tasks_insert on public.tasks for insert with check (public.is_workspace_member(workspace_id));
create policy tasks_update on public.tasks for update using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy tasks_delete on public.tasks for delete using (public.is_manager(workspace_id));
revoke update on public.tasks from authenticated, anon;
grant update (title, due_at, status, assigned_to, completed_at) on public.tasks to authenticated;

create policy drafts_select on public.reply_drafts for select using (public.is_workspace_member(workspace_id));
create policy drafts_insert on public.reply_drafts for insert with check (public.is_workspace_member(workspace_id) and status = 'pending_approval' and source in ('manual', 'ai') and rule_id is null);
create policy drafts_update on public.reply_drafts for update using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
revoke update on public.reply_drafts from authenticated, anon;
grant update (body, status) on public.reply_drafts to authenticated;

create policy usage_select on public.usage_counters for select using (public.is_workspace_member(workspace_id));
create policy subscriptions_select on public.subscriptions for select using (public.is_workspace_member(workspace_id));
create policy activity_select on public.activity_log for select using (public.is_workspace_member(workspace_id) or public.is_platform_admin());
create policy activity_insert on public.activity_log for insert with check (public.is_workspace_member(workspace_id) and actor_id = auth.uid());

-- People may approve, reject or edit drafts; only the service-role sender marks them sent/failed.
create or replace function public.guard_draft_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_service_role() then return new; end if;
  if old.status in ('sent') then raise exception 'sent replies cannot be changed' using errcode = 'P0001'; end if;
  if new.status not in ('pending_approval', 'approved', 'rejected') then
    raise exception 'replies are marked sent by the sending service only' using errcode = '42501';
  end if;
  if new.body is distinct from old.body and new.status = 'approved' and old.status = 'approved' then
    new.status := 'pending_approval';
  end if;
  if new.status = 'approved' and old.status <> 'approved' then new.approved_by := auth.uid(); end if;
  return new;
end;
$$;
create trigger drafts_guard before update on public.reply_drafts for each row execute function public.guard_draft_update();

insert into storage.buckets (id, name, public, file_size_limit)
values ('email-attachments', 'email-attachments', false, 26214400)
on conflict (id) do nothing;

create policy attachments_read on storage.objects for select to authenticated
  using (bucket_id = 'email-attachments' and public.is_workspace_member(((storage.foldername(name))[1])::uuid));

create or replace function public.seed_workspace_defaults(ws uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.categories (workspace_id, key, name, description, keywords, color) values
    (ws, 'invoice', 'Invoices', 'Supplier invoices, bills, statements of account and payment requests.', '{invoice,bill,"amount due","payment due",statement,remittance,"tax invoice"}', '#2563EB'),
    (ws, 'purchase_order', 'Purchase orders', 'Purchase orders and order confirmations from customers or suppliers.', '{"purchase order","po number","po#","order confirmation"}', '#0891B2'),
    (ws, 'sales_lead', 'Sales leads', 'New prospects asking about pricing, quotes, demos or services.', '{quote,pricing,"how much",demo,proposal,interested,"get started"}', '#16A34A'),
    (ws, 'customer_enquiry', 'Customer enquiries', 'Existing customers asking questions or requesting help.', '{question,help,"how do i",enquiry,inquiry,"could you"}', '#7C3AED'),
    (ws, 'complaint', 'Complaints', 'Unhappy customers, service failures, refund or cancellation demands.', '{complaint,disappointed,unacceptable,refund,terrible,"not happy",cancel}', '#DC2626'),
    (ws, 'hr_request', 'HR requests', 'Job applications, leave requests, payroll and employment questions.', '{resume,cv,application,leave,payroll,"annual leave",candidate,position}', '#DB2777'),
    (ws, 'internal', 'Internal', 'Messages between colleagues inside the company.', '{}', '#64748B'),
    (ws, 'urgent', 'Urgent', 'Time-critical issues: outages, legal deadlines, safety, anything needing action today.', '{urgent,asap,immediately,outage,down,"legal action",deadline}', '#EA580C'),
    (ws, 'general', 'General', 'Anything that doesn''t fit another category.', '{}', '#94A3B8')
  on conflict (workspace_id, key) do nothing;
  insert into public.departments (workspace_id, name, description) values
    (ws, 'Accounts Payable', 'Invoices, bills and payment questions'),
    (ws, 'Customer Support', 'Customer enquiries and complaints'),
    (ws, 'Sales', 'New leads and quotes'),
    (ws, 'HR', 'Recruitment and staff matters')
  on conflict (workspace_id, name) do nothing;
end;
$$;
revoke execute on function public.seed_workspace_defaults(uuid) from public, anon, authenticated;

create or replace function public.create_workspace(p_name text, p_slug text)
returns public.workspaces language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); ws public.workspaces;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  insert into public.workspaces (name, slug, owner_id) values (trim(p_name), lower(p_slug), uid) returning * into ws;
  insert into public.memberships (workspace_id, user_id, role) values (ws.id, uid, 'owner');
  perform public.seed_workspace_defaults(ws.id);
  insert into public.activity_log (workspace_id, actor_id, action) values (ws.id, uid, 'workspace.created');
  return ws;
end;
$$;

create or replace function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); user_email text; inv public.invitations;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select email into user_email from auth.users where id = uid;
  select * into inv from public.invitations where token = p_token and accepted_at is null and expires_at > now() for update;
  if inv.id is null then raise exception 'invitation is invalid or has expired' using errcode = 'P0002'; end if;
  if inv.email <> lower(user_email) then raise exception 'this invitation was sent to a different email address' using errcode = '42501'; end if;
  insert into public.memberships (workspace_id, user_id, role) values (inv.workspace_id, uid, inv.role) on conflict do nothing;
  update public.invitations set accepted_at = now() where id = inv.id;
  insert into public.activity_log (workspace_id, actor_id, action, metadata) values (inv.workspace_id, uid, 'member.joined', jsonb_build_object('role', inv.role));
  return inv.workspace_id;
end;
$$;

create or replace function public.get_invitation(p_token text)
returns table (workspace_name text, email text, role public.member_role, expired boolean)
language sql stable security definer set search_path = '' as $$
  select w.name, i.email, i.role, (i.expires_at <= now() or i.accepted_at is not null)
    from public.invitations i join public.workspaces w on w.id = i.workspace_id where i.token = p_token;
$$;

create or replace function public.rotate_inbound_token(p_mailbox uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare m public.mailboxes; v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  select * into m from public.mailboxes where id = p_mailbox;
  if m.id is null or not public.is_manager(m.workspace_id) then raise exception 'mailbox not found' using errcode = 'P0002'; end if;
  if m.provider <> 'forwarding' then raise exception 'only forwarding mailboxes have an inbound URL' using errcode = 'P0001'; end if;
  update public.mailboxes set inbound_token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex') where id = m.id;
  insert into public.activity_log (workspace_id, actor_id, action, metadata) values (m.workspace_id, auth.uid(), 'mailbox.token_rotated', jsonb_build_object('mailbox', m.name));
  return v_token;
end;
$$;

-- Stores one inbound message idempotently, counts usage, and queues an automation run unless the
create or replace function public.ingest_email(p_mailbox uuid, p_email jsonb, p_attachments jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  m public.mailboxes; v_email uuid; v_exec uuid; v_cap integer; v_used integer;
  month_start date := date_trunc('month', now() at time zone 'utc')::date; a jsonb;
begin
  if not public.is_service_role() then raise exception 'ingestion is service-only' using errcode = '42501'; end if;
  select * into m from public.mailboxes where id = p_mailbox;
  if m.id is null then raise exception 'mailbox not found' using errcode = 'P0002'; end if;
  if m.status = 'paused' then return jsonb_build_object('status', 'paused'); end if;

  insert into public.emails (workspace_id, mailbox_id, message_id, thread_key, from_address, from_name, to_addresses, subject, body_text, received_at)
  values (m.workspace_id, m.id, left(p_email ->> 'message_id', 500), left(p_email ->> 'thread_key', 500),
          left(lower(p_email ->> 'from_address'), 254), left(coalesce(p_email ->> 'from_name', ''), 200),
          coalesce(array(select left(jsonb_array_elements_text(p_email -> 'to'), 254)), '{}'),
          left(coalesce(p_email ->> 'subject', ''), 1000), left(coalesce(p_email ->> 'body_text', ''), 100000),
          coalesce((p_email ->> 'received_at')::timestamptz, now()))
  on conflict (mailbox_id, message_id) do nothing
  returning id into v_email;

  if v_email is null then
    select id into v_email from public.emails where mailbox_id = m.id and message_id = left(p_email ->> 'message_id', 500);
    return jsonb_build_object('status', 'duplicate', 'email_id', v_email);
  end if;

  for a in select value from jsonb_array_elements(coalesce(p_attachments, '[]')) loop
    insert into public.attachments (workspace_id, email_id, file_name, mime_type, size_bytes, kind, storage_path)
    values (m.workspace_id, v_email, left(a ->> 'file_name', 255), left(a ->> 'mime_type', 120), (a ->> 'size_bytes')::integer,
            coalesce(a ->> 'kind', 'other'), a ->> 'storage_path');
  end loop;

  update public.mailboxes set last_received_at = now(), last_error = null where id = m.id;
  insert into public.usage_counters (workspace_id, period) values (m.workspace_id, month_start) on conflict do nothing;
  select u.emails into v_used from public.usage_counters u where u.workspace_id = m.workspace_id and u.period = month_start for update;
  update public.usage_counters set emails = emails + 1 where workspace_id = m.workspace_id and period = month_start;
  select pl.emails_per_month into v_cap from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = m.workspace_id;

  if v_cap is not null and v_used >= v_cap then
    update public.emails set status = 'needs_review', summary = 'Not automated: this month''s email allowance for your plan is used up.' where id = v_email;
    return jsonb_build_object('status', 'over_limit', 'email_id', v_email);
  end if;

  insert into public.executions (workspace_id, email_id, trigger, idempotency_key)
  values (m.workspace_id, v_email, 'email.received', 'email:' || v_email || ':received')
  returning id into v_exec;
  return jsonb_build_object('status', 'queued', 'email_id', v_email, 'execution_id', v_exec);
end;
$$;

create or replace function public.mailbox_for_token(p_token text)
returns uuid language sql stable security definer set search_path = '' as $$
  select m.id from public.mailboxes m join public.workspaces w on w.id = m.workspace_id
   where m.provider = 'forwarding' and w.status = 'active'
     and m.inbound_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

create or replace function public.claim_executions(p_limit integer default 10)
returns setof public.executions language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_service_role() then raise exception 'worker only' using errcode = '42501'; end if;
  update public.executions set status = 'dead', finished_at = now(), error = coalesce(error, 'Timed out while running')
   where status = 'running' and locked_at < now() - interval '5 minutes' and attempts >= max_attempts;
  return query
  update public.executions e set status = 'running', locked_at = now(), attempts = e.attempts + 1,
         started_at = coalesce(e.started_at, now())
   where e.id in (
     select id from public.executions
      where (status in ('queued', 'failed') and next_attempt_at <= now())
         or (status = 'running' and locked_at < now() - interval '5 minutes')
      order by next_attempt_at
      limit least(greatest(p_limit, 1), 50)
      for update skip locked)
  returning e.*;
end;
$$;

create or replace function public.complete_execution(p_execution uuid, p_ok boolean, p_error text default null, p_final boolean default false)
returns public.execution_status language plpgsql security definer set search_path = '' as $$
declare e public.executions; outcome public.execution_status;
begin
  if not public.is_service_role() then raise exception 'worker only' using errcode = '42501'; end if;
  select * into e from public.executions where id = p_execution for update;
  if e.id is null or e.status <> 'running' then return e.status; end if;
  if p_ok then
    outcome := 'succeeded';
  elsif p_final or e.attempts >= e.max_attempts then
    outcome := 'dead';
  else
    outcome := 'failed';
  end if;
  update public.executions
     set status = outcome,
         error = case when p_ok then null else left(p_error, 2000) end,
         finished_at = case when outcome in ('succeeded', 'dead') then now() end,
         duration_ms = case when outcome in ('succeeded', 'dead') then (extract(epoch from now() - started_at) * 1000)::integer end,
         next_attempt_at = case when outcome = 'failed' then now() + make_interval(mins => power(5, e.attempts - 1)::integer) else next_attempt_at end
   where id = e.id;
  if outcome = 'dead' then
    update public.emails set status = 'failed' where id = e.email_id;
    insert into public.activity_log (workspace_id, action, metadata)
    values (e.workspace_id, 'automation.failed', jsonb_build_object('execution_id', e.id, 'email_id', e.email_id, 'error', left(p_error, 300)));
  end if;
  return outcome;
end;
$$;

create or replace function public.retry_execution(p_execution uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.executions;
begin
  select * into e from public.executions where id = p_execution for update;
  if e.id is null or not public.is_workspace_member(e.workspace_id) then raise exception 'run not found' using errcode = 'P0002'; end if;
  if e.status <> 'dead' then raise exception 'only failed runs can be retried' using errcode = 'P0001'; end if;
  update public.executions set status = 'queued', next_attempt_at = now(), max_attempts = attempts + 1, finished_at = null where id = e.id;
  update public.emails set status = 'processing' where id = e.email_id;
  insert into public.activity_log (workspace_id, actor_id, action, metadata) values (e.workspace_id, auth.uid(), 'automation.retried', jsonb_build_object('execution_id', e.id));
end;
$$;

create or replace function public.rerun_email(p_email uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare em public.emails; v_exec uuid; n integer;
begin
  select * into em from public.emails where id = p_email;
  if em.id is null or not public.is_workspace_member(em.workspace_id) then raise exception 'email not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.executions where email_id = em.id and status in ('queued', 'running')) then
    raise exception 'this email is already being processed' using errcode = 'P0001';
  end if;
  select count(*) into n from public.executions where email_id = em.id;
  insert into public.executions (workspace_id, email_id, trigger, idempotency_key)
  values (em.workspace_id, em.id, 'manual.rerun', 'email:' || em.id || ':rerun:' || n)
  returning id into v_exec;
  update public.emails set status = 'processing' where id = em.id;
  insert into public.activity_log (workspace_id, actor_id, action, metadata) values (em.workspace_id, auth.uid(), 'automation.rerun', jsonb_build_object('email_id', em.id));
  return v_exec;
end;
$$;

-- AI metering. Members (assistant panel) and the worker (service role) both consume calls.
create or replace function public.consume_ai_call(ws uuid, p_input_tokens integer default 0, p_output_tokens integer default 0)
returns table (allowed boolean, used integer, cap integer)
language plpgsql security definer set search_path = '' as $$
declare month_start date := date_trunc('month', now() at time zone 'utc')::date; v_cap integer; v_used integer;
begin
  if not public.is_service_role() and not public.is_workspace_member(ws) then raise exception 'not a member of this workspace' using errcode = '42501'; end if;
  select pl.ai_calls_per_month into v_cap from public.workspaces w join public.plan_limits pl on pl.plan = w.plan where w.id = ws;
  insert into public.usage_counters (workspace_id, period) values (ws, month_start) on conflict do nothing;
  select u.ai_calls into v_used from public.usage_counters u where u.workspace_id = ws and u.period = month_start for update;
  if v_cap is not null and v_used >= v_cap then return query select false, v_used, v_cap; return; end if;
  update public.usage_counters
     set ai_calls = ai_calls + 1, ai_input_tokens = ai_input_tokens + greatest(p_input_tokens, 0), ai_output_tokens = ai_output_tokens + greatest(p_output_tokens, 0)
   where workspace_id = ws and period = month_start;
  return query select true, v_used + 1, v_cap;
end;
$$;

create or replace function public.record_ai_tokens(ws uuid, p_input_tokens integer, p_output_tokens integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_service_role() and not public.is_workspace_member(ws) then raise exception 'not a member' using errcode = '42501'; end if;
  update public.usage_counters
     set ai_input_tokens = ai_input_tokens + greatest(p_input_tokens, 0), ai_output_tokens = ai_output_tokens + greatest(p_output_tokens, 0)
   where workspace_id = ws and period = date_trunc('month', now() at time zone 'utc')::date;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_workspace(text, text)', 'accept_invitation(text)', 'rotate_inbound_token(uuid)', 'retry_execution(uuid)',
    'rerun_email(uuid)', 'consume_ai_call(uuid, integer, integer)', 'record_ai_tokens(uuid, integer, integer)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
  foreach f in array array[
    'ingest_email(uuid, jsonb, jsonb)', 'mailbox_for_token(text)', 'claim_executions(integer)', 'complete_execution(uuid, boolean, text, boolean)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
grant execute on function public.get_invitation(text) to anon, authenticated;
