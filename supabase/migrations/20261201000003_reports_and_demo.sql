create or replace function public.mp_overview(ws uuid, p_days integer default 30)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with e as (select * from public.emails where workspace_id = ws and received_at > now() - make_interval(days => least(greatest(p_days, 1), 365))),
       x as (select * from public.executions where workspace_id = ws and created_at > now() - make_interval(days => least(greatest(p_days, 1), 365)))
  select jsonb_build_object(
    'emails', (select count(*) from e),
    'auto_categorised', (select count(*) from e where classification_source in ('ai', 'rules')),
    'routed', (select count(*) from e where status in ('routed', 'done')),
    'needs_review', (select count(*) from public.emails where workspace_id = ws and status = 'needs_review'),
    'failed_runs', (select count(*) from public.executions where workspace_id = ws and status = 'dead'),
    'runs_finished', (select count(*) from x where status in ('succeeded', 'dead')),
    'runs_succeeded', (select count(*) from x where status = 'succeeded'),
    'avg_processing_ms', (select round(avg(duration_ms)) from x where status = 'succeeded'),
    'pending_drafts', (select count(*) from public.reply_drafts where workspace_id = ws and status = 'pending_approval'),
    'open_tasks', (select count(*) from public.tasks where workspace_id = ws and status = 'open')
  );
$$;

create or replace function public.mp_daily(ws uuid, p_days integer default 14)
returns table (day date, received bigint, automated bigint, failed bigint)
language sql stable security invoker set search_path = '' as $$
  with days as (select (current_date - g)::date as day from generate_series(least(greatest(p_days, 1), 90) - 1, 0, -1) g)
  select d.day,
         (select count(*) from public.emails e where e.workspace_id = ws and e.received_at::date = d.day),
         (select count(*) from public.emails e where e.workspace_id = ws and e.received_at::date = d.day and e.status in ('routed', 'done')),
         (select count(*) from public.executions x where x.workspace_id = ws and x.created_at::date = d.day and x.status = 'dead')
    from days d order by d.day;
$$;

create or replace function public.mp_breakdown(ws uuid, p_days integer default 30)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'color', c.color, 'count', n) order by n desc)
        from (select category_id, count(*) n from public.emails
               where workspace_id = ws and category_id is not null and received_at > now() - make_interval(days => p_days)
               group by category_id) t join public.categories c on c.id = t.category_id), '[]'::jsonb),
    'departments', coalesce((
      select jsonb_agg(jsonb_build_object('name', d.name, 'count', n, 'open', o) order by n desc)
        from (select department_id, count(*) n, count(*) filter (where status in ('routed', 'needs_review')) o from public.emails
               where workspace_id = ws and department_id is not null and received_at > now() - make_interval(days => p_days)
               group by department_id) t join public.departments d on d.id = t.department_id), '[]'::jsonb)
  );
$$;

grant execute on function public.mp_overview(uuid, integer) to authenticated;
grant execute on function public.mp_daily(uuid, integer) to authenticated;
grant execute on function public.mp_breakdown(uuid, integer) to authenticated;

create or replace function public.seed_demo_workspace(p_owner uuid, p_members uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  ws uuid; mb_accounts uuid; mb_hello uuid; member uuid; em uuid; ex uuid; cat uuid; dep uuid;
  r_invoice uuid; r_complaint uuid; r_lead uuid; r_hr uuid; r_urgent uuid;
  t jsonb; i integer := 0; k integer; v_at timestamptz; conf numeric; dur integer;
  templates jsonb := '[
    ["invoice","Coastline Office Supplies","accounts@coastline-supplies.example","Tax invoice INV-20418 for November","Hi team,\n\nPlease find attached tax invoice INV-20418 for $1,284.50, due 14 December. Payment details are on the invoice.\n\nThanks,\nRuth","INV-20418.pdf"],
    ["invoice","Metro Cloud Hosting","billing@metrocloud.example","Your invoice MC-88213 is ready","Your monthly invoice MC-88213 for $412.00 has been issued. Amount due by the 20th.","MC-88213.pdf"],
    ["invoice","Brightline Signage","ar@brightline.example","Statement of account – overdue balance","Hello, our records show invoice BS-1190 ($720.00) is now 15 days overdue. Could you let us know when payment will be made?",null],
    ["purchase_order","Oakridge Builders","purchasing@oakridge.example","Purchase order PO-5521 – year-end financials","Please find PO-5521 attached for the year-end financial statements engagement we discussed.","PO-5521.pdf"],
    ["sales_lead","Priya Raman","priya@greenleaf-cafe.example","Quote for monthly bookkeeping?","Hi, I run a small café with 6 staff and we''re looking for someone to handle bookkeeping and BAS. Could you send me pricing? Thanks, Priya",null],
    ["sales_lead","Daniel Ortiz","dan@ortizdesign.example","Interested in your tax planning service","We''re a two-person design studio and our revenue has doubled this year. Interested in a tax planning session — what does it cost and when could we meet?",null],
    ["customer_enquiry","Helen Brooks","helen@brooksflorist.example","Question about my BAS lodgement","Hi, could you confirm whether my September BAS has been lodged? I haven''t seen a confirmation yet.",null],
    ["customer_enquiry","Mark Feeney","mark@feeneyplumbing.example","How do I add a new employee to payroll?","We''ve hired an apprentice starting Monday. What do you need from me to set them up in payroll?","new-starter-form.xlsx"],
    ["complaint","Grace Whitfield","grace@whitfieldlegal.example","Still waiting on my tax return – not happy","This is the third time I''ve asked about my return. It was promised two weeks ago. This is unacceptable and I''m considering moving firms.",null],
    ["complaint","Tom Archer","tom@archer-auto.example","Incorrect fees on last invoice","Your latest invoice charged us for a service we didn''t receive. I''d like a refund of the $180 adjustment please.",null],
    ["hr_request","Aisha Mensah","aisha.mensah@mail.example","Application: Graduate Accountant position","Dear hiring manager, please find my resume attached for the Graduate Accountant role advertised on your website.","Aisha-Mensah-CV.pdf"],
    ["hr_request","Leo Park","leo@harbourline.example","Annual leave request 23–27 Dec","Hi, I''d like to request annual leave from 23 to 27 December. My client work will be up to date before then.",null],
    ["urgent","ATO Notices","no-reply@notices.example","Action required: lodgement deadline tomorrow","A lodgement for one of your clients is due tomorrow. Penalties apply for late lodgement.",null],
    ["internal","Sam Lee","sam@harbourline.example","Team lunch Friday","Lunch is booked for Friday at 12:30 at the corner bistro. Let me know dietary requirements.",null],
    ["general","Local Business Network","events@lbn.example","Invitation: December networking breakfast","You''re invited to our December networking breakfast. RSVP by the 10th.",null]
  ]';
begin
  perform setseed(0.17);
  delete from public.workspaces where is_demo;

  insert into public.workspaces (name, slug, owner_id, plan, is_demo, review_threshold)
  values ('Harbourline Accounting', 'demo', p_owner, 'business', true, 0.60) returning id into ws;
  insert into public.memberships (workspace_id, user_id, role) values (ws, p_owner, 'owner');
  foreach member in array coalesce(p_members, '{}') loop
    insert into public.memberships (workspace_id, user_id, role) values (ws, member, 'member');
  end loop;
  perform public.seed_workspace_defaults(ws);
  update public.departments set notify_email = 'ap@harbourline.example' where workspace_id = ws and name = 'Accounts Payable';

  insert into public.mailboxes (workspace_id, name, provider, address, inbound_token_hash, last_received_at)
  values (ws, 'Accounts inbox', 'forwarding', 'accounts@harbourline.example', encode(extensions.digest('demo-accounts-inbox-token', 'sha256'), 'hex'), now() - interval '40 minutes')
  returning id into mb_accounts;
  insert into public.mailboxes (workspace_id, name, provider, address, inbound_token_hash, last_received_at)
  values (ws, 'Hello inbox', 'forwarding', 'hello@harbourline.example', encode(extensions.digest('demo-hello-inbox-token', 'sha256'), 'hex'), now() - interval '2 hours')
  returning id into mb_hello;

  insert into public.rules (workspace_id, name, priority, conditions, actions, created_by) values
    (ws, 'Invoices to Accounts Payable', 10,
     jsonb_build_array(jsonb_build_object('field', 'category', 'operator', 'is', 'value', 'invoice')),
     jsonb_build_array(
       jsonb_build_object('type', 'route', 'department', (select id from public.departments where workspace_id = ws and name = 'Accounts Payable')),
       jsonb_build_object('type', 'tag', 'tag', 'to-pay'),
       jsonb_build_object('type', 'create_task', 'title', 'Enter bill: {{subject}}', 'due_in_days', 3)), p_owner)
    returning id into r_invoice;
  insert into public.rules (workspace_id, name, priority, conditions, actions, created_by) values
    (ws, 'Complaints: escalate and draft a reply', 20,
     jsonb_build_array(jsonb_build_object('field', 'category', 'operator', 'is', 'value', 'complaint')),
     jsonb_build_array(
       jsonb_build_object('type', 'route', 'department', (select id from public.departments where workspace_id = ws and name = 'Customer Support')),
       jsonb_build_object('type', 'set_urgency', 'urgency', 'high'),
       jsonb_build_object('type', 'draft_reply', 'instructions', 'Apologise sincerely, acknowledge the delay and promise an update within one business day.')), p_owner)
    returning id into r_complaint;
  insert into public.rules (workspace_id, name, priority, conditions, actions, created_by) values
    (ws, 'New leads to Sales', 30,
     jsonb_build_array(jsonb_build_object('field', 'category', 'operator', 'is', 'value', 'sales_lead')),
     jsonb_build_array(
       jsonb_build_object('type', 'route', 'department', (select id from public.departments where workspace_id = ws and name = 'Sales')),
       jsonb_build_object('type', 'draft_reply', 'instructions', 'Thank them, ask two qualifying questions and offer a 20-minute call.')), p_owner)
    returning id into r_lead;
  insert into public.rules (workspace_id, name, priority, conditions, actions, created_by) values
    (ws, 'Applications and leave to HR', 40,
     jsonb_build_array(jsonb_build_object('field', 'category', 'operator', 'is', 'value', 'hr_request')),
     jsonb_build_array(jsonb_build_object('type', 'route', 'department', (select id from public.departments where workspace_id = ws and name = 'HR'))), p_owner)
    returning id into r_hr;
  insert into public.rules (workspace_id, name, priority, match, conditions, actions, created_by) values
    (ws, 'Urgent anything', 5, 'any',
     jsonb_build_array(jsonb_build_object('field', 'category', 'operator', 'is', 'value', 'urgent'), jsonb_build_object('field', 'subject', 'operator', 'contains', 'value', 'urgent')),
     jsonb_build_array(jsonb_build_object('type', 'set_urgency', 'urgency', 'high'), jsonb_build_object('type', 'tag', 'tag', 'urgent')), p_owner)
    returning id into r_urgent;

  for k in 0..2 loop
    for t in select value from jsonb_array_elements(templates) loop
      i := i + 1;
      v_at := now() - make_interval(days => 13 - ((i * 3) % 14), hours => (i * 5) % 9, mins => (i * 17) % 60);
      select id into cat from public.categories where workspace_id = ws and key = t ->> 0;
      select id into dep from public.departments where workspace_id = ws and name = case t ->> 0
        when 'invoice' then 'Accounts Payable' when 'purchase_order' then 'Accounts Payable' when 'complaint' then 'Customer Support'
        when 'customer_enquiry' then 'Customer Support' when 'sales_lead' then 'Sales' when 'hr_request' then 'HR' else null end;
      conf := case when i % 11 = 0 then 0.42 else round((0.72 + random() * 0.26)::numeric, 2) end;
      dur := 900 + (random() * 4200)::integer;

      insert into public.emails (workspace_id, mailbox_id, message_id, from_address, from_name, to_addresses, subject, body_text, received_at,
                                 status, category_id, confidence, classification_source, urgency, sentiment, summary, department_id, created_at)
      values (ws, case when t ->> 0 in ('invoice', 'purchase_order') then mb_accounts else mb_hello end,
              '<demo-' || i || '@harbourline.example>', t ->> 2, t ->> 1,
              array[case when t ->> 0 in ('invoice', 'purchase_order') then 'accounts@harbourline.example' else 'hello@harbourline.example' end],
              t ->> 3 || case when k > 0 then ' (#' || (k + 1) || ')' else '' end, t ->> 4, v_at,
              case when conf < 0.6 then 'needs_review' when dep is null then 'done' when k = 2 and i % 2 = 0 then 'routed' else 'done' end::public.email_status,
              cat, conf, 'ai',
              case when t ->> 0 in ('complaint', 'urgent') then 'high' when t ->> 0 = 'internal' then 'low' else 'normal' end::public.urgency,
              case when t ->> 0 = 'complaint' then 'negative' when t ->> 0 in ('sales_lead', 'hr_request') then 'positive' else 'neutral' end::public.sentiment,
              case t ->> 0
                when 'invoice' then 'Supplier invoice or payment request; check amount and due date.'
                when 'complaint' then 'Customer is unhappy and wants a response; risk of churn.'
                when 'sales_lead' then 'Prospect asking for pricing; good fit for a discovery call.'
                when 'hr_request' then 'HR matter to action by the HR team.'
                when 'urgent' then 'Time-critical deadline: needs action today.'
                else 'General message.' end,
              case when conf < 0.6 then null else dep end, v_at)
      returning id into em;

      if t ->> 5 is not null then
        insert into public.attachments (workspace_id, email_id, file_name, mime_type, size_bytes, kind, extracted_text, extracted)
        values (ws, em, t ->> 5,
                case when t ->> 5 like '%.pdf' then 'application/pdf' else 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' end,
                40000 + (random() * 200000)::integer,
                case when t ->> 5 like '%.pdf' then 'pdf' else 'spreadsheet' end,
                case when t ->> 5 like '%.pdf' then 'TAX INVOICE ' || (t ->> 3) || E'\nAmount due on receipt. Fictional demo document.' else null end,
                case when t ->> 5 like '%.xlsx' then '{"sheets":1,"rows":12,"columns":["Name","Start date","TFN declared"]}'::jsonb else '{"pages":1}'::jsonb end);
      end if;

      insert into public.executions (workspace_id, email_id, trigger, idempotency_key, status, attempts, started_at, finished_at, duration_ms, created_at, error)
      values (ws, em, 'email.received', 'email:' || em || ':received',
              case when i in (8, 31) then 'dead' else 'succeeded' end::public.execution_status,
              case when i in (8, 31) then 3 else 1 end, v_at + interval '2 seconds', v_at + make_interval(secs => 2 + dur / 1000.0), dur, v_at,
              case when i in (8, 31) then 'Step "Send to CRM" failed: the receiver did not respond within 10 seconds.' end)
      returning id into ex;

      insert into public.execution_steps (execution_id, workspace_id, attempt, step_key, kind, name, status, message, duration_ms, created_at) values
        (ex, ws, 1, 'extract', 'extract', 'Read attachments', case when t ->> 5 is null then 'skipped' else 'ok' end::public.step_status,
         case when t ->> 5 is null then 'No attachments' else 'Extracted text from ' || (t ->> 5) end, 120, v_at + interval '2 seconds'),
        (ex, ws, 1, 'classify', 'classify', 'Classify email', 'ok',
         'Category: ' || (select name from public.categories where id = cat) || ' (' || round(conf * 100) || '% confidence)', 800 + (random() * 2000)::integer, v_at + interval '3 seconds');
      if conf < 0.6 then
        insert into public.execution_steps (execution_id, workspace_id, attempt, step_key, kind, name, status, message, created_at)
        values (ex, ws, 1, 'finalize', 'finalize', 'Hold for review', 'ok', 'Confidence below the 60% threshold, so it was held for a person to check.', v_at + interval '4 seconds');
      elsif dep is not null then
        insert into public.execution_steps (execution_id, workspace_id, attempt, step_key, kind, name, status, message, created_at)
        values (ex, ws, 1, 'rule:' || coalesce(case t ->> 0 when 'invoice' then r_invoice when 'complaint' then r_complaint when 'sales_lead' then r_lead when 'hr_request' then r_hr end, r_hr),
                'rule', 'Rule matched', 'ok', 'Matched: category is ' || (t ->> 0), v_at + interval '4 seconds'),
               (ex, ws, 1, 'route', 'action', 'Route to department', 'ok', 'Routed to ' || (select name from public.departments where id = dep), v_at + interval '4 seconds');
      end if;
      if i in (8, 31) then
        insert into public.execution_steps (execution_id, workspace_id, attempt, step_key, kind, name, status, message, created_at)
        values (ex, ws, 3, 'webhook', 'action', 'Send to CRM', 'error', 'The receiver did not respond within 10 seconds.', v_at + interval '30 minutes');
        update public.emails set status = 'failed' where id = em;
      end if;

      if t ->> 0 = 'invoice' and conf >= 0.6 then
        insert into public.tasks (workspace_id, email_id, department_id, title, due_at, status, created_at, completed_at)
        values (ws, em, dep, 'Enter bill: ' || (t ->> 3), v_at + interval '3 days', case when k < 2 then 'done' else 'open' end::public.task_status, v_at,
                case when k < 2 then v_at + interval '1 day' end);
      end if;
      if t ->> 0 in ('complaint', 'sales_lead') and conf >= 0.6 then
        insert into public.reply_drafts (workspace_id, email_id, body, status, source, rule_id, created_at, sent_at)
        values (ws, em,
                case when t ->> 0 = 'complaint'
                  then 'Hi ' || split_part(t ->> 1, ' ', 1) || E',\n\nI''m sorry for the delay and the frustration it has caused. I''m looking into this personally and will update you by the end of tomorrow.\n\nKind regards,\nHarbourline Accounting'
                  else 'Hi ' || split_part(t ->> 1, ' ', 1) || E',\n\nThanks for getting in touch. To give you an accurate quote, could you tell me roughly how many transactions you have each month and whether you use accounting software today? Happy to jump on a 20-minute call this week.\n\nKind regards,\nHarbourline Accounting' end,
                case when k < 2 then 'sent' else 'pending_approval' end::public.draft_status, 'ai',
                case when t ->> 0 = 'complaint' then r_complaint else r_lead end, v_at, case when k < 2 then v_at + interval '2 hours' end);
      end if;
    end loop;
  end loop;

  update public.rules r set run_count = (select count(*) from public.execution_steps s where s.workspace_id = ws and s.step_key = 'rule:' || r.id),
                            last_matched_at = now() - interval '3 hours'
   where r.workspace_id = ws;
  insert into public.usage_counters (workspace_id, period, emails, ai_calls, ai_input_tokens, ai_output_tokens)
  values (ws, date_trunc('month', now() at time zone 'utc')::date, i, i + 12, i * 1350, i * 210)
  on conflict (workspace_id, period) do update set emails = excluded.emails;
  insert into public.subscriptions (workspace_id, status) values (ws, 'demo');
  return ws;
end;
$$;
revoke execute on function public.seed_demo_workspace(uuid, uuid[]) from public, anon, authenticated;
