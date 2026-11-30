# Setup, configuration and deployment

Target: **Vercel** + **Supabase Cloud** (Postgres, Auth, Storage), with **GitHub Actions** as the
free scheduler for the automation queue.

## 1. Supabase

1. Create a project; then from the repository root:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push        # schema, RLS, RPCs, private 'email-attachments' bucket
   ```
   **Never run `supabase/seed.sql` in production** (test users with known passwords).
2. Auth → URL configuration: Site URL `https://your-domain.com`, redirect `https://your-domain.com/**`.
3. Auth → SMTP: a real sender for password resets.
4. Copy the project URL, publishable key and secret key.

## 2. Vercel

Import the repository and set the environment variables (see `.env.example`):

| Variable                                                                                  | Required           | Notes                                                     |
| ----------------------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`                                                                     | ✅                 | Inbound URLs are built from it                            |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | ✅                 | Secret key is server-only                                 |
| `CRON_SECRET`                                                                             | ✅                 | `openssl rand -hex 32`                                    |
| `CONNECTIONS_ENCRYPTION_KEY`                                                              | for Slack/webhooks | `openssl rand -hex 32`; back it up, never rotate casually |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`                                                    | optional           | AI classification and drafts                              |
| `RESEND_API_KEY`, `EMAIL_FROM`                                                            | optional           | Sending approved replies and notifications                |
| `STRIPE_*` (4)                                                                            | optional           | Billing                                                   |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`                                                   | optional           | Public demo                                               |

The function timeout for `/api/cron/process` is 60 s (`maxDuration`). The worker handles up to 10
runs per pass.

## 3. Run the queue

Incoming email is queued instantly. It is processed when the worker runs:

- **GitHub Actions (free, included):** set repository secrets `APP_URL` and `CRON_SECRET`.
  `.github/workflows/process-cron.yml` calls `/api/cron/process` every 5 minutes. GitHub may delay
  scheduled runs at busy times.
- **Vercel Pro:** change the `process` cron in `vercel.json` to `* * * * *` for minute-level latency.
- **Any scheduler** sending `Authorization: Bearer $CRON_SECRET`.

`vercel.json` ships with daily crons only, because Vercel's Hobby plan allows nothing more frequent.

## 4. Connect an inbound provider

In the app, create a mailbox and copy the inbound URL, then point a provider at it (see the
Mailboxes page or `docs/integrations.md`). The simplest option is **Postmark inbound**: create an
inbound stream, set its webhook to the URL, and forward `accounts@yourco.com` to Postmark's
inbound address. Test with a real email before relying on it.

## 5. Demo workspace

Create `demo@your-domain.com` (auto-confirm) and optional members, then in SQL:

```sql
select public.seed_demo_workspace(
  (select id from auth.users where email = 'demo@your-domain.com'),
  array(select id from auth.users where email in ('member1@your-domain.com')));
```

Set `DEMO_USER_*` and redeploy. The demo resets nightly. Visitors can send test emails but can't
change mailboxes or integrations.

## 6. Admin, Stripe, backups

- Platform admin: `update public.profiles set is_platform_admin = true where email = '…';` then `/admin`.
- Stripe: Prices Pro $39 / Business $129, webhook at `/api/stripe/webhook` for checkout + subscription events, test in test mode first.
- Backups: Supabase Pro daily backups, or a scheduled `supabase db dump`. Attachments live in Storage (back up the bucket separately). Keep the encryption key in a password manager.

## 7. Verification

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm db:reset && pnpm test:e2e      # E2E server on port 3400
```
