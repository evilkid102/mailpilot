import { z } from 'zod'

export interface CategoryOption {
  key: string
  name: string
  description: string
  keywords: string[]
}

export interface EmailForAi {
  from: string
  fromName: string
  subject: string
  body: string
  attachmentText: string
}

export const classificationSchema = z.object({
  category: z.string().describe('The key of the best matching category'),
  confidence: z.number().describe('0 to 1: how sure you are about the category'),
  urgency: z.enum(['low', 'normal', 'high']),
  sentiment: z.enum(['positive', 'neutral', 'negative']),
  summary: z.string().describe('One or two sentences: what the sender wants and what to do next'),
  extracted: z
    .object({
      company: z.string().nullable(),
      amount: z
        .string()
        .nullable()
        .describe('Money amount with currency symbol if present, e.g. $1,284.50'),
      reference: z.string().nullable().describe('Invoice, PO, order or ticket number'),
      due_date: z.string().nullable().describe('YYYY-MM-DD if a due date or deadline is stated'),
      phone: z.string().nullable(),
      next_action: z.string().nullable().describe('The single most useful next step for the team'),
    })
    .describe('Key facts. Null when not present; never guess.'),
})
export type Classification = z.infer<typeof classificationSchema>

export interface AiUsage {
  inputTokens: number
  outputTokens: number
}

export interface DraftRequest {
  email: EmailForAi
  instructions: string
  businessName: string
}

export const REWRITE_STYLES = {
  shorter: 'Make it shorter and more direct.',
  friendlier: 'Make it warmer and friendlier.',
  formal: 'Make it more formal and professional.',
} as const
export type RewriteStyle = keyof typeof REWRITE_STYLES

export interface MailAi {
  readonly mode: 'live' | 'demo'
  classify: (
    categories: CategoryOption[],
    email: EmailForAi,
  ) => Promise<{ result: Classification; usage: AiUsage }>
  draftReply: (request: DraftRequest) => Promise<{ text: string; usage: AiUsage }>
  rewrite: (text: string, style: RewriteStyle) => Promise<{ text: string; usage: AiUsage }>
}

export class AiError extends Error {
  constructor(
    message: string,
    readonly userMessage: string,
    readonly isRetryable = false,
  ) {
    super(message)
    this.name = 'AiError'
  }
}

const NO_USAGE: AiUsage = { inputTokens: 0, outputTokens: 0 }
export { NO_USAGE }

export function normaliseClassification(
  c: Classification,
  categories: CategoryOption[],
): Classification {
  const keys = new Set(categories.map((x) => x.key))
  const known = keys.has(c.category)
  const fallback = keys.has('general') ? 'general' : (categories[0]?.key ?? 'general')
  const clip = (s: string | null, n: number) => (s ? s.trim().slice(0, n) || null : null)
  const due =
    c.extracted.due_date && /^\d{4}-\d{2}-\d{2}$/.test(c.extracted.due_date)
      ? c.extracted.due_date
      : null
  return {
    category: known ? c.category : fallback,
    confidence: known ? Math.min(1, Math.max(0, Math.round(c.confidence * 100) / 100)) : 0.3,
    urgency: c.urgency,
    sentiment: c.sentiment,
    summary: c.summary.trim().slice(0, 600),
    extracted: {
      company: clip(c.extracted.company, 120),
      amount: clip(c.extracted.amount, 40),
      reference: clip(c.extracted.reference, 80),
      due_date: due,
      phone: clip(c.extracted.phone, 40),
      next_action: clip(c.extracted.next_action, 200),
    },
  }
}
