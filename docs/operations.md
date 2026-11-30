# Operating costs, limitations and roadmap

## Running costs (estimates; verify vendor pricing)

| Stage           | Hosting         | Database/storage  | Inbound provider        | AI                | Total           |
| --------------- | --------------- | ----------------- | ----------------------- | ----------------- | --------------- |
| Launch / demo   | Vercel Hobby $0 | Supabase Free $0  | Postmark free tier / $0 | $0 (keyword mode) | **$0 + domain** |
| First customers | Vercel Pro ~$20 | Supabase Pro ~$25 | ~$15 (Postmark)         | pay-per-use       | **~$60 + AI**   |

AI cost depends on email length and the model. `usage_counters` records input and output tokens per
workspace per month, so real cost can be measured rather than guessed. Use a smaller model via
`ANTHROPIC_MODEL` for high volume.

## Known limitations

- No direct Gmail or Microsoft 365 connection; forwarding only (see integrations).
- No OCR: scanned PDFs and images are stored but not read.
- Classification accuracy is not measured or claimed. The review threshold and dry-run tester exist for that reason.
- Queue latency depends on the scheduler (5 minutes with the included GitHub workflow; minute-level on Vercel Pro).
- Rate limiting is in-memory per instance; use Redis/Upstash for strict global limits.
- Threads aren't grouped: each email is processed on its own (`thread_key` is stored for later grouping).
- One language tested (English) in keyword mode; Claude handles other languages but this hasn't been measured.

## Roadmap

1. Gmail and Microsoft 365 adapters (once verification is in place) using the existing `ingestEmail`.
2. OCR for scanned attachments (e.g. a document-AI API) behind the same extraction step.
3. Thread grouping and conversation view.
4. Per-category accuracy reports from people's corrections (manual re-categorisation is already recorded).
5. HubSpot/Pipedrive native lead actions; Microsoft Teams notifications.
6. Redis/BullMQ worker option for high volume.
