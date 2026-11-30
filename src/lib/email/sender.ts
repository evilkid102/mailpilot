import 'server-only'
import { optionalEnv } from '@/lib/shared'

export type DeliveryOutcome = 'sent' | 'failed' | 'not_configured'

interface OutboundEmail {
  to: string
  subject: string
  text: string
  replyTo?: string
}

const RESEND_ENDPOINT = 'https://api.resend.com/emails'
const SEND_TIMEOUT_MS = 10_000

/**
 * Sends an agent reply by email via Resend's REST API. Returns 'not_configured' (never throws)
 * when credentials are absent so the UI can show an honest delivery state.
 */
export async function sendEmail(email: OutboundEmail): Promise<DeliveryOutcome> {
  const apiKey = optionalEnv('RESEND_API_KEY')
  const from = optionalEnv('EMAIL_FROM')
  if (!apiKey || !from) return 'not_configured'

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    })
    if (!response.ok) {
      console.error(`[email] Resend responded ${response.status}`)
      return 'failed'
    }
    return 'sent'
  } catch (err) {
    console.error('[email] send failed:', err instanceof Error ? err.name : 'unknown')
    return 'failed'
  }
}

export function replySubject(subject: string, number: number): string {
  const base = subject.replace(/^(re:\s*)+/i, '').replace(/\s*\[#\d+\]\s*$/, '')
  return `Re: ${base} [#${number}]`
}
