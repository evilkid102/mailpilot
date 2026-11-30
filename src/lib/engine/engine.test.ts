// @vitest-environment node
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { describe, expect, test } from 'vitest'
import { classifyByKeywords, dueDate, extractFacts } from '@/lib/ai/demo'
import { normaliseClassification } from '@/lib/ai/types'
import { extractAttachment } from './extract'
import {
  isSafeRegex,
  parseStoredRule,
  renderTemplate,
  ruleMatches,
  ruleSchema,
  type EvalContext,
} from './rules'

const ctx: EvalContext = {
  category: 'invoice',
  from: 'billing@metrocloud.example',
  subject: 'Your invoice MC-88213 is ready',
  body: 'Amount due by the 20th.',
  urgency: 'normal',
  sentiment: 'neutral',
  attachmentKinds: ['pdf'],
  mailbox: 'mb-1',
}

describe('rule conditions', () => {
  test('"all" needs every condition; "any" needs one', () => {
    const conditions = [
      { field: 'category' as const, operator: 'is' as const, value: 'invoice' },
      { field: 'from' as const, operator: 'ends_with' as const, value: '@other.example' },
    ]
    expect(ruleMatches({ match: 'all', conditions }, ctx).matched).toBe(false)
    expect(ruleMatches({ match: 'any', conditions }, ctx)).toEqual({
      matched: true,
      reasons: ['Category is “invoice”'],
    })
  })

  test('supports attachments, case-insensitive text and safe regexes', () => {
    const r = (field: string, operator: string, value: string) =>
      ruleMatches({ match: 'all', conditions: [{ field, operator, value } as never] }, ctx).matched
    expect(r('has_attachment', 'is', 'true')).toBe(true)
    expect(r('attachment_kind', 'is', 'pdf')).toBe(true)
    expect(r('subject', 'contains', 'INVOICE')).toBe(true)
    expect(r('subject', 'matches', 'MC-\\d+')).toBe(true)
    expect(r('body', 'not_contains', 'refund')).toBe(true)
  })

  test('rejects dangerous regexes and invalid operators when a rule is saved', () => {
    expect(isSafeRegex('(a+)+$')).toBe(false)
    expect(isSafeRegex('[')).toBe(false)
    const bad = ruleSchema.safeParse({
      name: 'x',
      conditions: [{ field: 'category', operator: 'contains', value: 'x' }],
      actions: [{ type: 'mark_done' }],
    })
    expect(bad.success).toBe(false)
  })

  test('stored rules drop invalid entries instead of executing them', () => {
    const parsed = parseStoredRule({
      match: 'all',
      conditions: [{ field: 'nope' }],
      actions: [{ type: 'tag', tag: 'ok' }, { type: 'rm -rf' }],
    })
    expect(parsed.conditions).toEqual([])
    expect(parsed.actions).toEqual([{ type: 'tag', tag: 'ok' }])
  })

  test('renders placeholders in task titles', () => {
    expect(
      renderTemplate('Enter bill: {{subject}} ({{ from }})', { subject: 'INV-1', from: 'a@b' }),
    ).toBe('Enter bill: INV-1 (a@b)')
  })
})

describe('keyword classifier (no-AI mode)', () => {
  const categories = [
    { key: 'invoice', name: 'Invoices', description: '', keywords: ['invoice', 'amount due'] },
    { key: 'complaint', name: 'Complaints', description: '', keywords: ['unacceptable', 'refund'] },
    { key: 'general', name: 'General', description: '', keywords: [] },
  ]

  test('picks the category with the strongest keyword evidence', () => {
    const result = classifyByKeywords(categories, {
      from: 'a@b',
      fromName: 'A',
      subject: 'Invoice INV-20418',
      body: 'Amount due: $1,284.50, due 14 December.',
      attachmentText: '',
    })
    expect(result.category).toBe('invoice')
    expect(result.confidence).toBeGreaterThanOrEqual(0.6)
    expect(result.extracted).toMatchObject({ amount: '$1,284.50', reference: 'INV-20418' })
  })

  test('falls back to General with low confidence when nothing matches', () => {
    const result = classifyByKeywords(categories, {
      from: 'a@b',
      fromName: '',
      subject: 'Hello',
      body: 'Just saying hi',
      attachmentText: '',
    })
    expect(result).toMatchObject({ category: 'general', confidence: 0.3 })
  })

  test('reads urgency and sentiment from wording', () => {
    const result = classifyByKeywords(categories, {
      from: 'a@b',
      fromName: '',
      subject: 'This is unacceptable',
      body: 'I need a refund ASAP.',
      attachmentText: '',
    })
    expect(result).toMatchObject({ category: 'complaint', urgency: 'high', sentiment: 'negative' })
  })

  test('parses due dates in day-month and ISO forms', () => {
    const now = new Date('2026-11-30T00:00:00Z')
    expect(dueDate('Payment due 14 December', now)).toBe('2026-12-14')
    expect(dueDate('due by 2027-01-05')).toBe('2027-01-05')
    expect(dueDate('due 31 February', now)).toBeNull()
    expect(extractFacts('Call 02 9123 4567').phone).toBe('02 9123 4567')
  })

  test('model output is forced onto a known category with clamped confidence', () => {
    const raw = {
      category: 'made_up',
      confidence: 1.7,
      urgency: 'high' as const,
      sentiment: 'neutral' as const,
      summary: ' x ',
      extracted: {
        company: null,
        amount: null,
        reference: null,
        due_date: 'soon',
        phone: null,
        next_action: null,
      },
    }
    expect(normaliseClassification(raw, categories)).toMatchObject({
      category: 'general',
      confidence: 0.3,
      summary: 'x',
      extracted: { due_date: null },
    })
  })
})

describe('attachment extraction', () => {
  test('reads text from a PDF', async () => {
    const doc = await PDFDocument.create()
    const page = doc.addPage()
    page.drawText('TAX INVOICE INV-777 Total 99.00', {
      x: 50,
      y: 700,
      font: await doc.embedFont(StandardFonts.Helvetica),
      size: 14,
    })
    const out = await extractAttachment('pdf', 'inv.pdf', await doc.save())
    expect(out.text).toContain('INV-777')
    expect(out.detail).toMatchObject({ pages: 1, hasText: true })
  })

  test('reads CSV rows and reports columns', async () => {
    const out = await extractAttachment(
      'spreadsheet',
      'staff.csv',
      new TextEncoder().encode('Name,Start date\nLeo,2026-12-01\n'),
    )
    expect(out.detail).toEqual({ sheets: 1, rows: 2, columns: ['Name', 'Start date'] })
    expect(out.text).toContain('Leo | 2026-12-01')
  })

  test('stores images without pretending to read them', async () => {
    const out = await extractAttachment('image', 'photo.png', new Uint8Array([0x89, 0x50]))
    expect(out.text).toBe('')
    expect(out.detail.note).toMatch(/no OCR/)
  })
})
