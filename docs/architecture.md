# Architecture

Next.js 16 App Router on Supabase. Authorisation: optimistic proxy redirect → data-access layer
with a role/capability matrix → **Postgres RLS and security-definer RPCs as the real boundary**.
Configuration (rules, categories, destinations) is separate from execution (executions, steps).

## Pipeline

```
Provider (Postmark / Mailgun / SendGrid / Zapier / test form)
   │  POST /api/inbound/{secret}        ← token stored as SHA-256; rate-limited; 30 MB cap
   ▼
normalize (src/lib/inbound/normalize.ts) → ingestEmail → RPC ingest_email
   │  • unique (mailbox, Message-ID) → duplicates return 200 "duplicate"
   │  • monthly allowance check → over limit: kept, flagged, not automated
   ▼
executions (queued)  ── worker: GET /api/cron/process (Bearer CRON_SECRET), or in-process after a test email
   │  claim_executions: FOR UPDATE SKIP LOCKED; stale "running" reclaimed after 5 min
   ▼
runExecution (src/lib/engine/runner.ts), every step logged with a stable key:
   extract → classify → [confidence < threshold → hold for review]
           → rules by priority → actions → finalize
   ▼
complete_execution: succeeded | failed (retry in 1, 5, 25 min) | dead (activity alert, manual retry)
```

**Idempotency:** each step has a stable key (`classify`, `rule:<id>:action:<n>`), and a partial
unique index allows only one `ok` row per key per run. A retry skips completed steps, so Slack
messages, webhooks, tasks and emails are never repeated. Outbound webhooks also carry an
`Idempotency-Key` that stays the same across retries.

**Errors:** a step error is classified as retryable (network, 5xx, 429, AI rate limit) or final
(4xx, bad configuration). Final errors dead-letter the run immediately.

**Concurrency and timeouts:** row-level locking means concurrent workers never run the same job.
Outbound HTTP calls time out after 10 seconds; AI calls after 60 seconds with 2 SDK retries.

**Why Postgres and not Redis:** at the volume of a first-year SaaS (thousands of emails a day), the
Postgres queue is simpler, transactional with the data, and has no extra paid service. Replace
`claim_executions` and the cron trigger with BullMQ/Redis workers if volume reaches tens of runs
per second.

## Schema (key tables)

| Table                   | Purpose                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `workspaces`            | Tenant; `review_threshold` (confidence below which mail waits for a person)                          |
| `mailboxes`             | Forwarding mailboxes; `inbound_token_hash`, `oauth_ciphertext` (unreadable by users)                 |
| `emails`                | Message + classification, extracted facts, department, assignee, tags, status                        |
| `attachments`           | Private storage path, kind, extracted text/structure                                                 |
| `categories`            | Workspace categories (description for AI, keywords for rules mode)                                   |
| `departments`           | Routing targets, optional notification email                                                         |
| `rules`                 | JSON conditions/actions validated by Zod on write and on read; priority, stop flag, auto-send opt-in |
| `destinations`          | Slack/webhook; URL and signing secret AES-256-GCM encrypted, masked hint readable                    |
| `executions`            | Queue + history: status, attempts, backoff, duration, error                                          |
| `execution_steps`       | Per-step log (kind, status, message, detail, timing, attempt)                                        |
| `tasks`, `reply_drafts` | Work produced by actions; drafts can't be marked sent by users (trigger)                             |
| `usage_counters`        | Emails, AI calls and tokens per month (plan limits and cost estimation)                              |

Plan rules enforced in the database: seat, mailbox and rule caps; the email allowance; the AI
quota; auto-send only on Business with a per-rule opt-in.

## Security

- Tenant isolation: RLS on every table; composite FKs `(workspace_id, …)`; users can't insert emails or call worker RPCs.
- Secrets: encrypted with `CONNECTIONS_ENCRYPTION_KEY`; column grants hide ciphertexts; service-role reads only after membership checks.
- Outbound requests: https only, DNS-resolved private/metadata IPs blocked (SSRF), no redirects, timeouts.
- Inbound: the secret URL token (48 hex), per-token+IP rate limit, size cap, executables dropped, attachment type sniffed from magic bytes.
- AI: email content is wrapped as untrusted data; output validated and clamped to known categories; replies always reviewed unless explicitly opted out.
- Rules: user regexes are length- and pattern-checked against catastrophic backtracking.

## Routes

| Route                       | Auth                 | Purpose                    |
| --------------------------- | -------------------- | -------------------------- |
| `POST /api/inbound/{token}` | Secret token in path | Receive email              |
| `GET /api/cron/process`     | `Bearer CRON_SECRET` | One pass of the queue      |
| `GET /api/cron/reset-demo`  | `Bearer CRON_SECRET` | Rebuild the demo workspace |
| `POST /api/stripe/webhook`  | Stripe signature     | Subscription sync          |

Server actions under `src/app/w/[slug]/*/actions.ts` all use `runWorkspaceAction` (auth,
membership, write rate limit, safe errors) and re-validate input with Zod.
