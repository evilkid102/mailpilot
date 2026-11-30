# Product, audience and business model

## The problem

Small and medium businesses run on shared inboxes: accounts@, hello@, jobs@. Someone reads every
message, decides what it is, forwards it to the right person, re-types the invoice amount
somewhere and remembers to follow up. That work is slow and error-prone, and it lives in one
person's head. Help-desk tools solve part of it, but they are priced per seat and built for support
teams, not for finance, HR or operations.

## Positioning

**"Every email, sorted before you open it."** MailPilot is an automation layer for shared
inboxes, not another inbox. It:

- classifies each email and pulls out the facts that matter
- routes the email by your rules
- logs every step, so you can trust the result

People stay in control of anything that leaves the company.

| Wedge                        | In the product                                                                                      |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Works with any mailbox today | Forwarding-based ingestion. No Google/Microsoft app approval needed                                 |
| Transparent automation       | Per-email run log with every step, confidence, and why a rule matched                               |
| Safe by default              | Low-confidence mail waits for a person; replies need approval; retries never duplicate side effects |
| Priced by inbox, not seat    | Plans scale by mailboxes and monthly volume                                                         |

## Target customers

Accounting firms, professional services, recruitment agencies, operations teams and small support
teams: 2–50 people who share 1–15 inboxes.

## Competitors (indicative; prices from third-party roundups, Nov 2026)

| Product                   | Focus                          | Price signal    |
| ------------------------- | ------------------------------ | --------------- |
| SaneBox                   | Personal triage overlay (IMAP) | from ~$7/mo     |
| Missive                   | Team inbox with AI rules       | ~$14–36/user/mo |
| Front                     | Shared inbox / customer ops    | ~$25+/seat/mo   |
| Gmelius                   | Gmail shared inbox             | ~$15–19/user/mo |
| Zapier/Make email parsers | DIY automation                 | usage-based     |

MailPilot's angle: automation-first (not a replacement inbox), department routing beyond support,
attachment reading, and a monitoring/run log that DIY Zaps lack.

## Plans (hypothesis, enforced in the database)

|                            | Free | Pro ($39/mo) | Business ($129/mo) |
| -------------------------- | ---- | ------------ | ------------------ |
| Mailboxes                  | 1    | 3            | 15                 |
| Emails / month             | 300  | 5,000        | 50,000             |
| Rules                      | 5    | 50           | Unlimited          |
| AI calls / month           | 100  | 5,000        | 50,000             |
| Team members               | 1    | 5            | 20                 |
| Slack & webhook actions    | –    | ✓            | ✓                  |
| Automatic replies (opt-in) | –    | –            | ✓                  |

Over the email allowance, mail is still received and kept, but not automated, and it is flagged for review.

## Feature list (v1)

- **Ingestion:** secret inbound URL per mailbox. Accepts Postmark, Mailgun and SendGrid payloads and a documented JSON format. Idempotent on Message-ID; attachments go to private storage; executables are dropped.
- **Extraction:** PDF text (unpdf), XLSX/CSV rows, plain text. Images are stored but not read (no OCR yet).
- **Classification:** nine default categories, editable. Claude with structured output, or deterministic keyword scoring. Also urgency, sentiment, summary and facts (amount, reference, due date, phone, next action).
- **Rules:** a trigger → condition → action builder with 9 condition fields and 11 action types, priorities, stop-processing, a dry-run tester, and a plain-language summary.
- **Actions:** route, assign, set urgency, tag, create task, mark done, draft reply, send automatic reply (opt-in), notify Slack, signed webhook to a CRM, notification email.
- **Monitoring:** runs list, per-step logs with timings, success rate, average processing time, automatic retries (1/5/25 min) and dead-lettering with manual retry.
- **People in control:** review queue, triage panel (category, department, assignee, status), reply drafts with AI rewrite, and approve-then-send.
- **Platform:** auth, workspaces, roles, invitations, Stripe billing, admin console, a public demo that resets nightly.

## Current status

Pre-launch: **no users, customers, revenue or traffic**. Demo content is fictional and labelled. No
accuracy figure is claimed for classification; it depends on each customer's mail.
