// @vitest-environment node
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { createDemoAi } from '@/lib/ai/demo'
import { encryptSecret, parseEncryptionKey } from '@/lib/crypto'
import { runWorker } from '@/lib/engine/worker'
import { ingestEmail } from '@/lib/inbound/ingest'
import { fromGeneric } from '@/lib/inbound/normalize'
import { verifySignature } from '@/lib/outbound/http'
import {
  admin,
  createUser,
  createWorkspace,
  deleteUsers,
  hasDatabase,
  setPlan,
  type TestUser,
} from './helpers'

const KEY_HEX = 'd'.repeat(64)
const SECRET = 'whsec_engine_test'

interface Hit {
  path: string
  headers: IncomingMessage['headers']
  body: string
}

describe.skipIf(!hasDatabase)('MailPilot automation engine', () => {
  let alice: TestUser
  let bob: TestUser
  let ws: { id: string; slug: string }
  let wsB: { id: string }
  let mailbox: string
  let server: Server
  let base: string
  let hits: Hit[] = []
  const status: Record<string, number> = {}
  let ap: string
  let slackDest: string
  let crmDest: string

  const deps = () => ({
    db: admin(),
    ai: createDemoAi(),
    appUrl: 'http://localhost:3400',
    sendEmail: async () => 'not_configured' as const,
  })

  const send = (overrides: Record<string, unknown> = {}) =>
    ingestEmail(
      admin(),
      mailbox,
      fromGeneric({
        from: 'Ruth <billing@coastline.example>',
        subject: 'Tax invoice INV-20418',
        text: 'Invoice attached. Amount due $1,284.50, due 14 December.',
        message_id: `<${Math.random()}@t>`,
        ...overrides,
      } as never),
    )

  async function steps(emailId: string) {
    const { data } = await admin()
      .from('executions')
      .select('id, status, attempts, execution_steps(step_key, status, message, attempt)')
      .eq('email_id', emailId)
      .order('created_at')
    return data ?? []
  }

  beforeAll(async () => {
    process.env.CONNECTIONS_ENCRYPTION_KEY = KEY_HEX
    process.env.ALLOW_PRIVATE_WEBHOOKS = 'true'
    server = createServer((req, res) => {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        hits.push({ path: req.url ?? '', headers: req.headers, body })
        res.writeHead(status[req.url ?? ''] ?? 200).end()
      })
    })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    alice = await createUser('alice')
    bob = await createUser('bob')
    ws = await createWorkspace(alice, 'Alpha Accounting')
    wsB = await createWorkspace(bob, 'Bravo Books')
    await setPlan(ws.id, 'pro')
    const { data: mb } = await alice.client
      .from('mailboxes')
      .insert({ workspace_id: ws.id, name: 'Accounts' })
      .select('id')
      .single()
    mailbox = mb!.id
    ap = (
      await alice.client
        .from('departments')
        .select('id')
        .eq('workspace_id', ws.id)
        .eq('name', 'Accounts Payable')
        .single()
    ).data!.id
    const key = parseEncryptionKey(KEY_HEX)!
    const dest = async (
      kind: 'slack' | 'webhook',
      name: string,
      path: string,
      secret: string | null,
    ) =>
      (
        await alice.client
          .from('destinations')
          .insert({
            workspace_id: ws.id,
            kind,
            name,
            url_hint: path,
            url_ciphertext: encryptSecret(base + path, key),
            secret_ciphertext: secret ? encryptSecret(secret, key) : null,
          })
          .select('id')
          .single()
      ).data!.id
    slackDest = await dest('slack', 'Team Slack', '/slack', null)
    crmDest = await dest('webhook', 'CRM', '/crm', SECRET)
    const { error } = await alice.client.from('rules').insert({
      workspace_id: ws.id,
      name: 'Invoices',
      priority: 10,
      conditions: [{ field: 'category', operator: 'is', value: 'invoice' }],
      actions: [
        { type: 'route', department: ap },
        { type: 'create_task', title: 'Enter bill: {{subject}}', due_in_days: 3 },
        { type: 'notify', destination: slackDest, message: 'New bill' },
        { type: 'webhook', destination: crmDest },
      ],
    })
    if (error) throw error
  })

  afterAll(async () => {
    server?.close()
    if (alice) await deleteUsers([alice, bob])
  })

  beforeEach(() => {
    hits = []
    for (const k of Object.keys(status)) delete status[k]
  })

  test('an invoice email is read, classified, routed, tasked and sent to Slack and the CRM', async () => {
    // Arrange: a real PDF attachment
    const pdf = await PDFDocument.create()
    pdf.addPage().drawText('TAX INVOICE INV-20418 TOTAL 1,284.50', {
      x: 40,
      y: 700,
      size: 12,
      font: await pdf.embedFont(StandardFonts.Helvetica),
    })
    const content = Buffer.from(await pdf.save()).toString('base64')
    const ingest = await send({
      attachments: [
        { filename: 'INV-20418.pdf', content_type: 'application/pdf', content_base64: content },
      ],
    })
    expect(ingest.status).toBe('queued')
    const emailId = (ingest as { emailId: string }).emailId

    // Act
    const summary = await runWorker(deps())

    // Assert
    expect(summary).toMatchObject({ processed: 1, succeeded: 1 })
    const { data: email } = await admin()
      .from('emails')
      .select(
        'status, department_id, confidence, classification_source, extracted, categories(key)',
      )
      .eq('id', emailId)
      .single()
    expect(email).toMatchObject({
      status: 'routed',
      department_id: ap,
      classification_source: 'rules',
      categories: { key: 'invoice' },
    })
    expect((email!.extracted as { reference: string }).reference).toBe('INV-20418')
    const { data: att } = await admin()
      .from('attachments')
      .select('extracted_text')
      .eq('email_id', emailId)
      .single()
    expect(att!.extracted_text).toContain('INV-20418')
    const { data: tasks } = await admin().from('tasks').select('title').eq('email_id', emailId)
    expect(tasks).toEqual([{ title: 'Enter bill: Tax invoice INV-20418' }])
    expect(hits.map((h) => h.path).sort()).toEqual(['/crm', '/slack'])
    const crm = hits.find((h) => h.path === '/crm')!
    expect(verifySignature(SECRET, crm.body, String(crm.headers['x-mailpilot-signature']))).toBe(
      true,
    )
    expect(JSON.parse(crm.body).email).toMatchObject({
      subject: 'Tax invoice INV-20418',
      category: 'invoice',
    })
    expect(JSON.parse(hits.find((h) => h.path === '/slack')!.body).text).toContain('New bill')
  })

  test('the same message delivered twice is stored and processed once', async () => {
    const first = await send({ message_id: '<same@t>' })
    const second = await send({ message_id: '<same@t>' })
    expect(first.status).toBe('queued')
    expect(second).toEqual({ status: 'duplicate', emailId: (first as { emailId: string }).emailId })
    await runWorker(deps())
    expect(await steps((first as { emailId: string }).emailId)).toHaveLength(1)
  })

  test('a failed webhook is retried later without re-sending the Slack message', async () => {
    status['/crm'] = 503
    const ingest = await send()
    const emailId = (ingest as { emailId: string }).emailId
    await runWorker(deps())
    let [run] = await steps(emailId)
    expect(run).toMatchObject({ status: 'failed', attempts: 1 })
    expect(hits.filter((h) => h.path === '/slack')).toHaveLength(1)

    status['/crm'] = 200
    await admin()
      .from('executions')
      .update({ next_attempt_at: new Date(Date.now() - 1000).toISOString() })
      .eq('id', run!.id)
    await runWorker(deps())
    ;[run] = await steps(emailId)
    expect(run!.status).toBe('succeeded')
    expect(hits.filter((h) => h.path === '/slack')).toHaveLength(1)
    expect(hits.filter((h) => h.path === '/crm')).toHaveLength(2)
    const crmKeys = new Set(
      hits.filter((h) => h.path === '/crm').map((h) => h.headers['idempotency-key']),
    )
    expect(crmKeys.size).toBe(1)
    const { count } = await admin()
      .from('tasks')
      .select('id', { count: 'exact', head: true })
      .eq('email_id', emailId)
    expect(count).toBe(1)
  })

  test('a rejected payload (4xx) dead-letters the run and a person can retry it', async () => {
    status['/crm'] = 422
    const emailId = ((await send()) as { emailId: string }).emailId
    await runWorker(deps())
    const [run] = await steps(emailId)
    expect(run).toMatchObject({ status: 'dead', attempts: 1 })
    expect(
      (await admin().from('emails').select('status').eq('id', emailId).single()).data!.status,
    ).toBe('failed')
    status['/crm'] = 200
    const { error } = await alice.client.rpc('retry_execution', { p_execution: run!.id })
    expect(error).toBeNull()
    await runWorker(deps())
    expect((await steps(emailId))[0]!.status).toBe('succeeded')
  })

  test('low-confidence emails are held for a person instead of being routed', async () => {
    const emailId = (
      (await send({ subject: 'Hello', text: 'Just checking in.' })) as { emailId: string }
    ).emailId
    await runWorker(deps())
    const { data } = await admin()
      .from('emails')
      .select('status, department_id')
      .eq('id', emailId)
      .single()
    expect(data).toEqual({ status: 'needs_review', department_id: null })
    expect(hits).toHaveLength(0)
  })

  test('over the monthly allowance, mail is kept but not automated', async () => {
    const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
      .toISOString()
      .slice(0, 10)
    await admin()
      .from('usage_counters')
      .update({ emails: 5000 })
      .eq('workspace_id', ws.id)
      .eq('period', month)
    const result = await send()
    expect(result.status).toBe('over_limit')
    await admin()
      .from('usage_counters')
      .update({ emails: 0 })
      .eq('workspace_id', ws.id)
      .eq('period', month)
  })

  test('another workspace sees nothing and cannot read secrets', async () => {
    const [emails, rules, dests, secret, token] = await Promise.all([
      bob.client.from('emails').select('id').eq('workspace_id', ws.id),
      bob.client.from('rules').select('id').eq('workspace_id', ws.id),
      bob.client.from('destinations').select('id').eq('workspace_id', ws.id),
      alice.client.from('destinations').select('url_ciphertext'),
      alice.client.from('mailboxes').select('inbound_token_hash'),
    ])
    expect([emails.data, rules.data, dests.data]).toEqual([[], [], []])
    expect(secret.error).not.toBeNull()
    expect(token.error).not.toBeNull()
    const insert = await bob.client
      .from('rules')
      .insert({ workspace_id: ws.id, name: 'x', actions: [{ type: 'mark_done' }] })
    expect(insert.error).not.toBeNull()
    expect(wsB.id).not.toBe(ws.id)
  })

  test('users cannot inject emails or run worker functions; only the service role can', async () => {
    const [ingest, claim] = await Promise.all([
      alice.client.rpc('ingest_email', {
        p_mailbox: mailbox,
        p_email: { message_id: 'x', from_address: 'a@b.c' },
      }),
      alice.client.rpc('claim_executions', { p_limit: 1 }),
    ])
    expect(ingest.error).not.toBeNull()
    expect(claim.error).not.toBeNull()
  })

  test('drafts can be approved by people but only the sender service marks them sent', async () => {
    const emailId = ((await send()) as { emailId: string }).emailId
    const { data: draft } = await alice.client
      .from('reply_drafts')
      .insert({ workspace_id: ws.id, email_id: emailId, body: 'Thanks!', source: 'manual' })
      .select('id')
      .single()
    const approve = await alice.client
      .from('reply_drafts')
      .update({ status: 'approved' })
      .eq('id', draft!.id)
    const fakeSend = await alice.client
      .from('reply_drafts')
      .update({ status: 'sent' })
      .eq('id', draft!.id)
    expect(approve.error).toBeNull()
    expect(fakeSend.error?.message).toMatch(/sending service/)
  })

  test('auto-reply rules need the Business plan and an explicit opt-in', async () => {
    const autoRule = {
      workspace_id: ws.id,
      name: 'Auto',
      actions: [{ type: 'auto_reply', template: 'Thanks!' }],
    }
    const noOptIn = await alice.client.from('rules').insert(autoRule)
    const proPlan = await alice.client.from('rules').insert({ ...autoRule, allow_auto_send: true })
    expect(noOptIn.error?.message).toMatch(/allow sending without approval/)
    expect(proPlan.error?.message).toMatch(/Business plan/)
  })

  test('mailbox inbound tokens are returned once and resolve only to their mailbox', async () => {
    const { data: token } = await alice.client.rpc('rotate_inbound_token', { p_mailbox: mailbox })
    expect(token).toMatch(/^[0-9a-f]{48}$/)
    expect((await admin().rpc('mailbox_for_token', { p_token: token! })).data).toBe(mailbox)
    expect((await admin().rpc('mailbox_for_token', { p_token: 'f'.repeat(48) })).data).toBeNull()
    const stolen = await bob.client.rpc('rotate_inbound_token', { p_mailbox: mailbox })
    expect(stolen.error).not.toBeNull()
  })
})
