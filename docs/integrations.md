# Integrations

| Integration                           | Status                                                       | How it was tested                                                      |
| ------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Inbound: Postmark JSON                | ✅ Working                                                   | Unit tests with Postmark-shaped payloads; E2E via the in-app test form |
| Inbound: Mailgun / SendGrid forms     | ✅ Working (parsers)                                         | Unit tests with multipart forms shaped like each provider's docs       |
| Inbound: generic JSON                 | ✅ Working                                                   | Unit + integration tests                                               |
| Slack incoming webhooks               | ✅ Working                                                   | Integration test against a live local receiver (Slack-shaped payload)  |
| Signed webhooks (CRM/Zapier/Make/n8n) | ✅ Working                                                   | Integration tests: signature, retries, idempotency key                 |
| Anthropic (Claude)                    | ✅ Implemented, ⚠️ not run against the live API in this repo | Keyword mode covered by tests; needs `ANTHROPIC_API_KEY`               |
| Resend (send replies/notifications)   | ✅ Implemented, ⚠️ untested without a key                    | Falls back to “copy and mark as sent”                                  |
| Gmail API / Microsoft Graph           | ❌ Not included                                              | Forwarding works with both today                                       |

The provider parsers were written to each provider's documented inbound format, but haven't been
exercised against a live Postmark, Mailgun or SendGrid account. Do a live test with your chosen
provider before launch.

## Inbound URL

Each forwarding mailbox has a URL `https://your-domain.com/api/inbound/<48 hex chars>`. It is shown
once; rotate it from **Mailboxes** if it leaks. Add `?format=postmark|mailgun|sendgrid` to force a
parser (it's auto-detected otherwise).

**Generic JSON** (Zapier, Make, n8n, scripts):

```json
{
  "message_id": "<abc@sender.example>",
  "from": "Ruth Smith <ruth@coastline.example>",
  "to": ["accounts@yourco.com"],
  "subject": "Tax invoice INV-30211",
  "text": "Please find attached…",
  "date": "2026-11-30T09:00:00Z",
  "attachments": [
    {
      "filename": "INV-30211.pdf",
      "content_type": "application/pdf",
      "content_base64": "JVBERi0x…"
    }
  ]
}
```

Responses: `202` queued, `200` duplicate or paused, `404` unknown token, `413` too large, `422`
invalid payload (e.g. no sender), `429` rate-limited. Providers retry on 5xx.

## Outbound webhooks

Each processed email is POSTed as JSON with the following headers:

- `X-MailPilot-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<body>")>`
- `Idempotency-Key: <run id>:<destination id>`, the same on every retry

```json
{
  "event": "email.processed",
  "delivery_id": "…",
  "email": {
    "id": "…",
    "from": { "address": "…", "name": "…" },
    "subject": "…",
    "received_at": "…",
    "category": "sales_lead",
    "urgency": "normal",
    "sentiment": "positive",
    "summary": "…",
    "extracted": { "amount": null, "reference": null, "due_date": null, "phone": "…" },
    "url": "https://your-domain.com/w/acme/inbox/…"
  }
}
```

Verify the signature as follows. Reject signatures older than 5 minutes.

```ts
import { createHmac, timingSafeEqual } from 'node:crypto'
export function verify(secret: string, raw: string, header: string) {
  const p = Object.fromEntries(header.split(',').map((kv) => kv.split('=')))
  if (Math.abs(Date.now() / 1000 - Number(p.t)) > 300) return false
  const a = createHmac('sha256', secret).update(`${p.t}.${raw}`).digest()
  const b = Buffer.from(p.v1 ?? '', 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}
```

Retries: network errors, timeouts, 408/425/429 and 5xx are retried after 1, 5 and 25 minutes.
Other 4xx responses fail the run immediately so a person can look. Steps that already succeeded
are never repeated.

## AI

Claude classifies into your categories using their descriptions, with structured output. It also
returns urgency, sentiment, a summary and facts (null when absent). Output is clamped to known
categories. Without a key, or once the monthly AI allowance is used, keyword scoring takes over
and the UI says so. Token usage is recorded per workspace for cost estimation.

## Direct mailbox connections (not included)

- **Gmail:** reading mail needs restricted scopes (`gmail.readonly`/`modify`). Public apps must pass Google's annual CASA security assessment (reported $10k+). Until then, use Gmail's forwarding.
- **Microsoft 365:** a Graph `Mail.Read` app needs Entra publisher verification and tenant admin consent. Forwarding works today.

The mailbox table already has `provider`, `oauth_ciphertext` and `sync_cursor` columns for these
adapters. Implement them against the same `ingestEmail` function.
