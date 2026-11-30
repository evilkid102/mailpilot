# MailPilot

**Email automation for shared inboxes. Every email, sorted before you open it.**

MailPilot receives a company's incoming email by forwarding. For each message it:

- reads any PDF or spreadsheet attachments
- classifies the email and extracts key facts (amounts, references, due dates)
- runs configurable rules (trigger → conditions → actions): route to a department, assign, tag, create a task, notify Slack, send to a CRM webhook or draft a reply

Every run is logged step by step and retried safely on failure. Replies are never sent without a person's approval, unless a Business-plan rule explicitly opts in.

|        |                                                                                                                                                                                                       |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack  | Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Radix UI · Motion · Recharts · Supabase (Postgres, Auth, Storage, RLS) · Anthropic API · Stripe · unpdf · read-excel-file |
| Tests  | 64 unit tests + 11 database-level engine tests (full pipeline against a live local HTTP receiver) + 9 end-to-end tests (Playwright, desktop + mobile)                                                 |
| Status | Feature-complete v1, pre-launch. No users or revenue yet.                                                                                                                                             |

## Quick start (local)

Requirements: Node 20.11+, pnpm 9, Docker Desktop.

```bash
pnpm install
pnpm db:start
pnpm db:reset
cp .env.example .env.local
pnpm dev
```

Fill `.env.local` from `npx supabase status`, open http://localhost:3000 and sign in with `demo@mailpilot.test` / `demo-password-123` (or **Explore the live demo**). Then open
**Mailboxes → Send a test email** to watch an email go through the pipeline, and open it to see
the step-by-step log. Password-reset mail appears in Mailpit at http://127.0.0.1:58324.

To try Slack/webhook integrations locally, set `CONNECTIONS_ENCRYPTION_KEY` (`openssl rand -hex 32`)
and `ALLOW_PRIVATE_WEBHOOKS=true`.

## Scripts

| Command                                  | What it does                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev` · `pnpm build` · `pnpm start` | Develop / build / serve                                                         |
| `pnpm lint` · `pnpm typecheck`           | ESLint (incl. React Compiler rules) · strict TypeScript                         |
| `pnpm test`                              | Unit + database integration tests (integration skips if Supabase isn't running) |
| `pnpm test:e2e`                          | Playwright suite (needs `db:start` + `db:reset`)                                |
| `pnpm db:reset` · `pnpm db:types`        | Rebuild local DB · regenerate typed schema                                      |
| `pnpm format` · `pnpm format:check`      | Prettier                                                                        |

## What works without third-party accounts

| Capability                                                                                 | Without keys                                             | With keys                                  |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ------------------------------------------ |
| Inbound email (forwarding webhook), attachments, rules, routing, tasks, runs, review queue | ✅ Full                                                  | ✅ Full                                    |
| Classification & fact extraction                                                           | Keyword rules + patterns (labelled “AI off”)             | Claude (`ANTHROPIC_API_KEY`)               |
| Reply drafts                                                                               | Templates                                                | Claude drafts, then a person approves them |
| Sending approved replies                                                                   | Copy & “mark as sent elsewhere”                          | Resend (`RESEND_API_KEY`, `EMAIL_FROM`)    |
| Slack & signed webhooks                                                                    | Needs `CONNECTIONS_ENCRYPTION_KEY` (no external account) | Works                                      |
| Gmail / Microsoft 365 direct connections                                                   | Not included (forward instead)                           | Not included in v1                         |
| Paid plans                                                                                 | Disabled with explanation; admin can set plans           | Stripe Checkout + Portal + webhook         |

## Documentation

- [Product, audience & business model](docs/product.md)
- [Architecture, engine, schema & API](docs/architecture.md)
- [Integrations: inbound formats, webhooks, Slack, AI](docs/integrations.md)
- [Setup, configuration & deployment](docs/deployment.md)
- [Operating costs, limitations & roadmap](docs/operations.md)
- [SideProjectors sales listing](docs/listing.md)
