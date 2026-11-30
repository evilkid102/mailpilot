import { z } from 'zod'

export const CONDITION_FIELDS = {
  category: { label: 'Category', operators: ['is', 'is_not'] },
  from: { label: 'Sender', operators: ['contains', 'not_contains', 'ends_with', 'is'] },
  subject: { label: 'Subject', operators: ['contains', 'not_contains', 'matches'] },
  body: { label: 'Body', operators: ['contains', 'not_contains', 'matches'] },
  urgency: { label: 'Urgency', operators: ['is', 'is_not'] },
  sentiment: { label: 'Sentiment', operators: ['is', 'is_not'] },
  has_attachment: { label: 'Has attachment', operators: ['is'] },
  attachment_kind: { label: 'Attachment type', operators: ['is'] },
  mailbox: { label: 'Mailbox', operators: ['is', 'is_not'] },
} as const

export type ConditionField = keyof typeof CONDITION_FIELDS
export const OPERATOR_LABELS: Record<string, string> = {
  is: 'is',
  is_not: 'is not',
  contains: 'contains',
  not_contains: 'does not contain',
  ends_with: 'ends with',
  matches: 'matches (regex)',
}

export const conditionSchema = z
  .object({
    field: z.enum(Object.keys(CONDITION_FIELDS) as [ConditionField, ...ConditionField[]]),
    operator: z.enum(['is', 'is_not', 'contains', 'not_contains', 'ends_with', 'matches']),
    value: z.string().trim().min(1, 'Enter a value').max(200),
  })
  .refine((c) => (CONDITION_FIELDS[c.field].operators as readonly string[]).includes(c.operator), {
    message: 'That operator does not apply to this field',
    path: ['operator'],
  })
  .refine((c) => c.operator !== 'matches' || isSafeRegex(c.value), {
    message: 'Use a simple pattern (no nested quantifiers, under 100 characters)',
    path: ['value'],
  })
export type Condition = z.infer<typeof conditionSchema>

const uuid = z.string().uuid()

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('route'), department: uuid }),
  z.object({ type: z.literal('assign'), user: uuid }),
  z.object({ type: z.literal('set_urgency'), urgency: z.enum(['low', 'normal', 'high']) }),
  z.object({
    type: z.literal('tag'),
    tag: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9][a-z0-9-]{0,29}$/, 'Tags: letters, numbers, dashes'),
  }),
  z.object({
    type: z.literal('notify'),
    destination: uuid,
    message: z.string().trim().max(300).optional(),
  }),
  z.object({
    type: z.literal('notify_email'),
    to: z.union([z.literal('department'), z.string().trim().toLowerCase().email()]),
  }),
  z.object({ type: z.literal('webhook'), destination: uuid }),
  z.object({
    type: z.literal('create_task'),
    title: z.string().trim().min(1).max(200),
    due_in_days: z.number().int().min(0).max(90).default(2),
  }),
  z.object({
    type: z.literal('draft_reply'),
    instructions: z.string().trim().max(500).default(''),
  }),
  z.object({ type: z.literal('auto_reply'), template: z.string().trim().min(1).max(4000) }),
  z.object({ type: z.literal('mark_done') }),
])
export type RuleAction = z.infer<typeof actionSchema>
export type ActionType = RuleAction['type']

export const ACTION_LABELS: Record<ActionType, string> = {
  route: 'Route to department',
  assign: 'Assign to teammate',
  set_urgency: 'Set urgency',
  tag: 'Add tag',
  notify: 'Notify Slack / webhook',
  notify_email: 'Send notification email',
  webhook: 'Send to CRM / webhook',
  create_task: 'Create task',
  draft_reply: 'Draft a reply for approval',
  auto_reply: 'Send reply automatically',
  mark_done: 'Mark as done',
}

/** Actions that reach outside MailPilot: never repeated once they have succeeded. */
export const EXTERNAL_ACTIONS: readonly ActionType[] = [
  'notify',
  'notify_email',
  'webhook',
  'auto_reply',
]

export const ruleSchema = z.object({
  name: z.string().trim().min(1, 'Name the rule').max(120),
  isEnabled: z.boolean().default(true),
  priority: z.coerce.number().int().min(0).max(10000).default(100),
  match: z.enum(['all', 'any']).default('all'),
  conditions: z.array(conditionSchema).max(20).default([]),
  actions: z.array(actionSchema).min(1, 'Add at least one action').max(10),
  stopProcessing: z.boolean().default(false),
  allowAutoSend: z.boolean().default(false),
})
export type RuleInput = z.input<typeof ruleSchema>

export interface EvalContext {
  category: string | null
  from: string
  subject: string
  body: string
  urgency: string | null
  sentiment: string | null
  attachmentKinds: string[]
  mailbox: string
}

export function isSafeRegex(pattern: string): boolean {
  if (pattern.length > 100 || /\([^)]*[+*][^)]*\)[+*{]/.test(pattern)) return false
  try {
    new RegExp(pattern, 'i')
    return true
  } catch {
    return false
  }
}

function fieldValue(c: Condition, ctx: EvalContext): string | string[] | boolean | null {
  switch (c.field) {
    case 'category':
      return ctx.category
    case 'from':
      return ctx.from.toLowerCase()
    case 'subject':
      return ctx.subject
    case 'body':
      return ctx.body.slice(0, 20_000)
    case 'urgency':
      return ctx.urgency
    case 'sentiment':
      return ctx.sentiment
    case 'has_attachment':
      return ctx.attachmentKinds.length > 0
    case 'attachment_kind':
      return ctx.attachmentKinds
    case 'mailbox':
      return ctx.mailbox
  }
}

export function testCondition(c: Condition, ctx: EvalContext): boolean {
  const actual = fieldValue(c, ctx)
  const expected = c.value.toLowerCase()
  if (typeof actual === 'boolean') return actual === (expected === 'true' || expected === 'yes')
  if (Array.isArray(actual)) return actual.includes(expected)
  const text = (actual ?? '').toLowerCase()
  switch (c.operator) {
    case 'is':
      return text === expected
    case 'is_not':
      return text !== expected
    case 'contains':
      return text.includes(expected)
    case 'not_contains':
      return !text.includes(expected)
    case 'ends_with':
      return text.endsWith(expected)
    case 'matches':
      return isSafeRegex(c.value) && new RegExp(c.value, 'i').test(actual as string)
  }
}

export interface RuleLike {
  match: 'all' | 'any' | string
  conditions: Condition[]
}

export function ruleMatches(
  rule: RuleLike,
  ctx: EvalContext,
): { matched: boolean; reasons: string[] } {
  if (rule.conditions.length === 0)
    return { matched: true, reasons: ['No conditions: applies to every email'] }
  const results = rule.conditions.map((c) => ({ c, ok: testCondition(c, ctx) }))
  const matched = rule.match === 'any' ? results.some((r) => r.ok) : results.every((r) => r.ok)
  const reasons = results
    .filter((r) => r.ok)
    .map(
      (r) => `${CONDITION_FIELDS[r.c.field].label} ${OPERATOR_LABELS[r.c.operator]} “${r.c.value}”`,
    )
  return { matched, reasons }
}

/** Parses stored JSON defensively: invalid entries are dropped, never executed. */
export function parseStoredRule(raw: { match: string; conditions: unknown; actions: unknown }) {
  const conditions = z
    .array(z.unknown())
    .catch([])
    .parse(raw.conditions)
    .flatMap((c) => {
      const r = conditionSchema.safeParse(c)
      return r.success ? [r.data] : []
    })
  const actions = z
    .array(z.unknown())
    .catch([])
    .parse(raw.actions)
    .flatMap((a) => {
      const r = actionSchema.safeParse(a)
      return r.success ? [r.data] : []
    })
  return { match: raw.match === 'any' ? ('any' as const) : ('all' as const), conditions, actions }
}

export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? '')
}
