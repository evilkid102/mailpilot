# SideProjectors listing (draft)

> Fill in the bracketed parts. Everything below is a property of the codebase or clearly marked as
> a projection. There are no users or revenue.

**Name:** MailPilot

**Tagline:** Email automation for shared inboxes: classify, extract, route, with every step logged.

## Description

MailPilot receives a company's email by forwarding, so no Google or Microsoft app approval is
needed. For each message it:

- reads PDF and spreadsheet attachments
- classifies the email with Claude or keyword rules, and extracts amounts, references and due dates
- runs trigger → condition → action rules: route to a department, create tasks, notify Slack, push to a CRM by signed webhook, or draft replies for approval

Every run has a step-by-step log, automatic retries that never duplicate side effects, and a review
queue for anything uncertain.

## What you get

- Next.js 16 + Supabase TypeScript codebase: multi-tenant, with RLS, roles, invitations, Stripe billing, admin and a public demo.
- A Postgres-backed automation engine: row-locked queue, retries with backoff, dead-lettering, step-level idempotency and timeouts.
- Inbound parsers for Postmark, Mailgun, SendGrid and generic JSON; secret inbound URLs.
- A rule builder with a dry-run tester; 11 action types; Slack and HMAC-signed webhooks with encrypted secrets and SSRF protection.
- A monitoring dashboard, runs page, reply drafts with an approval flow, and a tasks list.
- Tests: 64 unit, 11 database-level (full pipeline against a live HTTP receiver), 9 end-to-end.
- Docs: product, architecture, integrations, deployment, operations, this listing.

## Status (actual)

Revenue **$0**, customers **0**, traffic **none**. Not launched. Domain: [none/included].

## Business model

Subscription by mailboxes and monthly volume: Free / Pro $39 / Business $129 (hypothesis).

## Growth opportunities

- Gmail and Microsoft 365 adapters after platform verification (schema and ingestion are ready).
- Vertical templates (accounts payable, recruitment, property management).
- Partner channel: bookkeepers and MSPs setting it up for clients.

## Ideal buyer

An automation consultant, MSP or bookkeeping-tech founder who can sell to SMB operations teams.

## Asking price and justification

**Suggested: $[3,000–7,000]**:

- **Rebuild cost (projection):** about [8–12] weeks for an experienced developer to reach this scope with tests.
- **Pre-revenue:** valued on code quality, docs and demo. Real usage would matter more than features.
- **Disclosed:** no direct Gmail/M365 connection, no OCR, and classification accuracy is unmeasured.
