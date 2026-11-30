import { createHmac, timingSafeEqual } from 'node:crypto'
import { allowPrivateWebhooks, assertSafeWebhookUrl, UnsafeUrlError } from './url-guard'

export const SIGNATURE_HEADER = 'X-MailPilot-Signature'
const TIMEOUT_MS = 10_000
const TOLERANCE_SECONDS = 300

export function signBody(secret: string, body: string, timestamp: number): string {
  return `t=${timestamp},v1=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`
}

export function verifySignature(
  secret: string,
  body: string,
  header: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]))
  const t = Number(parts.t)
  if (!Number.isFinite(t) || !parts.v1 || Math.abs(nowSeconds - t) > TOLERANCE_SECONDS) return false
  const expected = Buffer.from(signBody(secret, body, t).split('v1=')[1]!, 'hex')
  const given = Buffer.from(parts.v1, 'hex')
  return expected.length === given.length && timingSafeEqual(expected, given)
}

export type PostOutcome =
  | { ok: true; status: number }
  | { ok: false; status: number | null; error: string; retryable: boolean }

export function classifyStatus(status: number): PostOutcome {
  if (status >= 200 && status < 300) return { ok: true, status }
  const retryable = status >= 500 || status === 408 || status === 425 || status === 429
  return { ok: false, status, retryable, error: `Receiver responded with HTTP ${status}.` }
}

/**
 * POSTs JSON to an outbound destination with SSRF protection, a timeout, no redirects, an
 * idempotency key and (optionally) an HMAC signature. Never throws for delivery problems.
 */
export async function postJson(
  rawUrl: string,
  payload: unknown,
  opts: { secret?: string | null; idempotencyKey: string; fetchImpl?: typeof fetch },
): Promise<PostOutcome> {
  let url: URL
  try {
    url = await assertSafeWebhookUrl(rawUrl, { allowPrivate: allowPrivateWebhooks() })
  } catch (err) {
    if (err instanceof UnsafeUrlError)
      return { ok: false, status: null, retryable: false, error: err.message }
    throw err
  }
  const body = JSON.stringify(payload)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'MailPilot/1.0',
    'Idempotency-Key': opts.idempotencyKey,
  }
  if (opts.secret)
    headers[SIGNATURE_HEADER] = signBody(opts.secret, body, Math.floor(Date.now() / 1000))
  try {
    const res = await (opts.fetchImpl ?? fetch)(url, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers,
      body,
    })
    await res.body?.cancel().catch(() => undefined)
    return classifyStatus(res.status)
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === 'TimeoutError'
    return {
      ok: false,
      status: null,
      retryable: true,
      error: timedOut
        ? 'The receiver did not respond within 10 seconds.'
        : 'Could not reach the receiver.',
    }
  }
}

export function maskUrl(raw: string): string {
  try {
    const u = new URL(raw)
    const tail = raw.replace(/\/+$/, '').slice(-4)
    return `${u.host}/…/${tail}`
  } catch {
    return '…'
  }
}
