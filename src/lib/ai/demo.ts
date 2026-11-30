import {
  NO_USAGE,
  type CategoryOption,
  type Classification,
  type EmailForAi,
  type MailAi,
  type RewriteStyle,
} from './types'

export function createDemoAi(): MailAi {
  return {
    mode: 'demo',
    classify: async (categories, email) => ({
      result: classifyByKeywords(categories, email),
      usage: NO_USAGE,
    }),
    draftReply: async ({ email, instructions, businessName }) => ({
      text: templateReply(email, instructions, businessName),
      usage: NO_USAGE,
    }),
    rewrite: async (text, style) => ({ text: rewriteDeterministic(text, style), usage: NO_USAGE }),
  }
}

const URGENT =
  /\b(urgent|asap|immediately|today|deadline|overdue|outage|down|legal action|final notice)\b/i
const NEGATIVE =
  /\b(unacceptable|disappointed|terrible|angry|not happy|complaint|refund|worst|frustrat\w*|cancel)\b/i
const POSITIVE = /\b(thanks|thank you|great|love|excited|interested|happy to|appreciate)\b/i
const LOW = /\b(newsletter|unsubscribe|invitation|lunch|fyi|no action needed)\b/i

function countMatches(text: string, keyword: string): number {
  const escaped = keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return (text.match(new RegExp(`\\b${escaped}\\b`, 'g')) ?? []).length
}

export function classifyByKeywords(
  categories: CategoryOption[],
  email: EmailForAi,
): Classification {
  const subject = email.subject.toLowerCase()
  const body = `${email.body}\n${email.attachmentText}`.toLowerCase()
  const scored = categories
    .map((c) => ({
      key: c.key,
      score: c.keywords.reduce(
        (s, k) => s + 2 * countMatches(subject, k) + Math.min(countMatches(body, k), 3),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score)
  const best = scored[0]
  const second = scored[1]?.score ?? 0
  const hasWinner = best && best.score > 0
  const fallback = categories.some((c) => c.key === 'general')
    ? 'general'
    : (categories[0]?.key ?? 'general')
  const confidence = hasWinner
    ? Math.min(0.92, 0.45 + best.score * 0.08 + (best.score - second) * 0.05)
    : 0.3
  const text = `${email.subject}\n${email.body}`
  return {
    category: hasWinner ? best.key : fallback,
    confidence: Math.round(confidence * 100) / 100,
    urgency: URGENT.test(text) ? 'high' : LOW.test(text) ? 'low' : 'normal',
    sentiment: NEGATIVE.test(text) ? 'negative' : POSITIVE.test(text) ? 'positive' : 'neutral',
    summary: firstSentence(email.body) || email.subject || 'No content.',
    extracted: extractFacts(`${text}\n${email.attachmentText}`),
  }
}

function firstSentence(body: string): string {
  const clean = body
    .replace(/^(hi|hello|dear)[^\n,]*[,\n]/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  const match = /^(.{10,240}?[.!?])(\s|$)/.exec(clean)
  return (match ? match[1]! : clean.slice(0, 200)).trim()
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

export function extractFacts(text: string): Classification['extracted'] {
  const amount =
    /(?:[$€£]|AUD|USD|EUR|GBP)\s?\d{1,3}(?:,\d{3})*(?:\.\d{2})?/i.exec(text)?.[0] ?? null
  const reference =
    /\b(?:INV|PO|ORD|MC|BS)[-#]?\s?\d{3,}\b|\b[A-Z]{2,5}-\d{3,}\b/.exec(text)?.[0] ?? null
  const phone =
    /(?:\+\d{1,3}[\s-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s-]?\d{3,4}[\s-]?\d{3,4}\b/.exec(text)?.[0] ??
    null
  return {
    company: null,
    amount,
    reference: reference?.replace(/\s/g, '') ?? null,
    due_date: dueDate(text),
    phone: phone && phone.replace(/\D/g, '').length >= 8 ? phone.trim() : null,
    next_action: null,
  }
}

export function dueDate(text: string, now = new Date()): string | null {
  const iso = /\bdue(?:\s+(?:by|on|date:?))?\s+(\d{4}-\d{2}-\d{2})\b/i.exec(text)
  if (iso) return iso[1]!
  const dm = /\bdue(?:\s+(?:by|on))?\s+(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)/i.exec(text)
  if (!dm) return null
  const month = MONTHS.findIndex((m) => m.startsWith(dm[2]!.toLowerCase().slice(0, 3)))
  if (month < 0) return null
  const day = Number(dm[1])
  let year = now.getUTCFullYear()
  if (
    Date.UTC(year, month, day) <
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 31 * 86_400_000
  )
    year += 1
  const d = new Date(Date.UTC(year, month, day))
  return d.getUTCDate() === day ? d.toISOString().slice(0, 10) : null
}

function templateReply(email: EmailForAi, instructions: string, businessName: string): string {
  const first = email.fromName.split(' ')[0] || 'there'
  const lines = [
    `Hi ${first},`,
    '',
    `Thanks for your email about “${email.subject || 'your message'}”.`,
  ]
  if (instructions) lines.push('', `[Edit before sending: ${instructions}]`)
  lines.push('', "We'll get back to you shortly.", '', 'Kind regards,', businessName)
  return lines.join('\n')
}

function rewriteDeterministic(text: string, style: RewriteStyle): string {
  if (style === 'shorter')
    return text
      .split(/\n\s*\n/)
      .slice(0, 3)
      .join('\n\n')
  if (style === 'formal') return text.replace(/^Hi /m, 'Dear ').replace(/\bThanks\b/g, 'Thank you')
  return text.replace(/^Dear /m, 'Hi ').replace(/Kind regards,/, 'Warm regards,')
}
