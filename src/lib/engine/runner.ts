import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createDemoAi } from '@/lib/ai/demo'
import { AiError, type AiUsage, type Classification, type MailAi } from '@/lib/ai/types'
import { decryptSecret, requireEncryptionKey } from '@/lib/crypto'
import { postJson } from '@/lib/outbound/http'
import type { Database, Json } from '@/lib/supabase/database.types'
import { extractAttachment } from './extract'
import {
  parseStoredRule,
  renderTemplate,
  ruleMatches,
  type EvalContext,
  type RuleAction,
} from './rules'

type Admin = SupabaseClient<Database>
type Tables = Database['public']['Tables']
type Execution = Tables['executions']['Row']
type Email = Tables['emails']['Row']

export interface OutboundEmail {
  to: string
  subject: string
  text: string
  replyTo?: string
}
export type SendEmail = (email: OutboundEmail) => Promise<'sent' | 'failed' | 'not_configured'>

export interface RunDeps {
  db: Admin
  ai: MailAi
  sendEmail: SendEmail
  appUrl: string
  fetchImpl?: typeof fetch
}

export interface RunResult {
  ok: boolean
  error?: string
  final?: boolean
}

export class StepError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message)
    this.name = 'StepError'
  }
}

interface StepOutcome {
  status: 'ok' | 'skipped'
  message: string
  detail?: Record<string, unknown>
}

interface RunState {
  email: Email
  ctx: EvalContext
  routed: boolean
  done: boolean
}

const ATTACHMENT_TEXT_FOR_AI = 6_000

/**
 * Executes one automation run for one email: extract → classify → (hold for review | rules →
 * actions) → finalize. Each step is logged with a stable key; on retry, steps that already
 * succeeded are skipped, so external side effects (Slack, webhooks, emails) never repeat.
 */
export async function runExecution(deps: RunDeps, execution: Execution): Promise<RunResult> {
  const { db } = deps
  if (!execution.email_id) return { ok: false, error: 'Run has no email.', final: true }
  const loaded = await loadContext(db, execution)
  if (!loaded) return { ok: false, error: 'The email no longer exists.', final: true }
  const { email, workspace, limits, categories, departments, rules, attachments, completed } =
    loaded

  const step = async (key: string, kind: string, name: string, fn: () => Promise<StepOutcome>) => {
    if (completed.has(key)) return
    const started = Date.now()
    try {
      const out = await fn()
      await recordStep(
        db,
        execution,
        key,
        kind,
        name,
        out.status,
        out.message,
        out.detail ?? {},
        Date.now() - started,
      )
    } catch (err) {
      const message =
        err instanceof StepError || err instanceof AiError
          ? err instanceof AiError
            ? err.userMessage
            : err.message
          : 'Unexpected error in this step.'
      if (!(err instanceof StepError || err instanceof AiError))
        console.error(`[engine] ${name}:`, err instanceof Error ? err.message : err)
      await recordStep(db, execution, key, kind, name, 'error', message, {}, Date.now() - started)
      throw err instanceof StepError
        ? err
        : new StepError(message, err instanceof AiError ? err.isRetryable : true)
    }
  }

  await db.from('emails').update({ status: 'processing' }).eq('id', email.id)
  const categoryKey = (id: string | null) => categories.find((c) => c.id === id)?.key ?? null
  const state: RunState = {
    email,
    routed: Boolean(email.department_id),
    done: false,
    ctx: {
      category: categoryKey(email.category_id),
      from: email.from_address,
      subject: email.subject,
      body: email.body_text,
      urgency: email.urgency,
      sentiment: email.sentiment,
      attachmentKinds: attachments.map((a) => a.kind),
      mailbox: email.mailbox_id,
    },
  }

  try {
    let attachmentText = attachments
      .map((a) => a.extracted_text ?? '')
      .join('\n')
      .slice(0, ATTACHMENT_TEXT_FOR_AI)
    await step('extract', 'extract', 'Read attachments', async () => {
      const pending = attachments.filter(
        (a) =>
          a.storage_path &&
          a.extracted_text === null &&
          ['pdf', 'spreadsheet', 'text'].includes(a.kind),
      )
      if (attachments.length === 0) return { status: 'skipped', message: 'No attachments' }
      const results: string[] = []
      for (const a of pending) {
        const { data: blob, error } = await db.storage
          .from('email-attachments')
          .download(a.storage_path!)
        if (error || !blob) throw new StepError(`Could not read ${a.file_name} from storage.`, true)
        try {
          const out = await extractAttachment(
            a.kind as Parameters<typeof extractAttachment>[0],
            a.file_name,
            new Uint8Array(await blob.arrayBuffer()),
          )
          await db
            .from('attachments')
            .update({
              extracted_text: out.text,
              extracted: out.detail as NonNullable<Json>,
              extraction_error: null,
            })
            .eq('id', a.id)
          a.extracted_text = out.text
          results.push(`${a.file_name}: ${out.text.length.toLocaleString('en-US')} characters`)
        } catch {
          await db
            .from('attachments')
            .update({ extraction_error: 'The file could not be read (damaged or protected).' })
            .eq('id', a.id)
          results.push(`${a.file_name}: could not be read`)
        }
      }
      attachmentText = attachments
        .map((a) => a.extracted_text ?? '')
        .join('\n')
        .slice(0, ATTACHMENT_TEXT_FOR_AI)
      return {
        status: 'ok',
        message: results.length
          ? results.join('; ')
          : `${attachments.length} attachment(s), nothing to read`,
        detail: { files: attachments.length },
      }
    })

    await step('classify', 'classify', 'Classify email', async () => {
      if (email.classification_source === 'manual')
        return { status: 'skipped', message: 'Category was set by a person' }
      const { result, mode, note } = await classify(
        deps,
        workspace.id,
        categories,
        email,
        attachmentText,
      )
      const category = categories.find((c) => c.key === result.category)
      await db
        .from('emails')
        .update({
          category_id: category?.id ?? null,
          confidence: result.confidence,
          classification_source: mode === 'live' ? 'ai' : 'rules',
          urgency: result.urgency,
          sentiment: result.sentiment,
          summary: result.summary,
          extracted: result.extracted as NonNullable<Json>,
        })
        .eq('id', email.id)
      Object.assign(state.ctx, {
        category: result.category,
        urgency: result.urgency,
        sentiment: result.sentiment,
      })
      Object.assign(state.email, {
        confidence: result.confidence,
        category_id: category?.id ?? null,
        classification_source: mode === 'live' ? 'ai' : 'rules',
      })
      return {
        status: 'ok',
        message: `${category?.name ?? result.category} (${Math.round(result.confidence * 100)}% confidence)${note ? `. ${note}` : ''}`,
        detail: { mode, urgency: result.urgency, sentiment: result.sentiment },
      }
    })

    const fresh = await reloadEmail(db, email.id)
    Object.assign(state.email, fresh)
    Object.assign(state.ctx, {
      category: categoryKey(fresh.category_id),
      urgency: fresh.urgency,
      sentiment: fresh.sentiment,
    })
    state.routed = Boolean(fresh.department_id)

    const threshold = Number(workspace.review_threshold)
    if (fresh.classification_source !== 'manual' && (fresh.confidence ?? 0) < threshold) {
      await step('finalize', 'finalize', 'Hold for review', async () => {
        await db.from('emails').update({ status: 'needs_review' }).eq('id', email.id)
        return {
          status: 'ok',
          message: `Confidence below the ${Math.round(threshold * 100)}% threshold, so it was held for a person to check.`,
        }
      })
      return { ok: true }
    }

    for (const rule of rules) {
      const parsed = parseStoredRule(rule)
      const { matched, reasons } = ruleMatches(parsed, state.ctx)
      if (!matched) continue
      await step(`rule:${rule.id}`, 'rule', `Rule: ${rule.name}`, async () => {
        await db
          .from('rules')
          .update({ run_count: rule.run_count + 1, last_matched_at: new Date().toISOString() })
          .eq('id', rule.id)
        return { status: 'ok', message: `Matched: ${reasons.join(', ')}` }
      })
      for (const [i, action] of parsed.actions.entries()) {
        await step(`rule:${rule.id}:action:${i}`, 'action', actionName(action), () =>
          runAction(deps, { workspace, limits, departments, rule, execution }, state, action),
        )
      }
      if (rule.stop_processing) break
    }

    await step('finalize', 'finalize', 'Finish', async () => {
      const current = await reloadEmail(db, email.id)
      const status =
        state.done || current.status === 'done' ? 'done' : state.routed ? 'routed' : 'needs_review'
      await db.from('emails').update({ status }).eq('id', email.id)
      return {
        status: 'ok',
        message:
          status === 'needs_review'
            ? 'No rule routed this email, so it is waiting in the review queue.'
            : `Status: ${status}`,
      }
    })
    return { ok: true }
  } catch (err) {
    const e = err instanceof StepError ? err : new StepError('Unexpected error.', true)
    return { ok: false, error: e.message, final: !e.retryable }
  }
}

function actionName(a: RuleAction): string {
  switch (a.type) {
    case 'route':
      return 'Route to department'
    case 'assign':
      return 'Assign'
    case 'set_urgency':
      return `Set urgency: ${a.urgency}`
    case 'tag':
      return `Tag: ${a.tag}`
    case 'notify':
      return 'Notify'
    case 'notify_email':
      return 'Notification email'
    case 'webhook':
      return 'Send to CRM / webhook'
    case 'create_task':
      return 'Create task'
    case 'draft_reply':
      return 'Draft reply'
    case 'auto_reply':
      return 'Send automatic reply'
    case 'mark_done':
      return 'Mark done'
  }
}

interface ActionEnv {
  workspace: Tables['workspaces']['Row']
  limits: Tables['plan_limits']['Row']
  departments: Tables['departments']['Row'][]
  rule: Tables['rules']['Row']
  execution: Execution
}

async function runAction(
  deps: RunDeps,
  env: ActionEnv,
  state: RunState,
  action: RuleAction,
): Promise<StepOutcome> {
  const { db } = deps
  const email = state.email
  const vars = {
    subject: email.subject,
    from: email.from_address,
    from_name: email.from_name || email.from_address,
    category: state.ctx.category ?? '',
    summary: email.summary ?? '',
  }
  const link = `${deps.appUrl}/w/${env.workspace.slug}/inbox/${email.id}`

  switch (action.type) {
    case 'route': {
      const dept = env.departments.find((d) => d.id === action.department)
      if (!dept) return { status: 'skipped', message: 'That department no longer exists.' }
      await db.from('emails').update({ department_id: dept.id }).eq('id', email.id)
      state.routed = true
      email.department_id = dept.id
      return { status: 'ok', message: `Routed to ${dept.name}` }
    }
    case 'assign': {
      const { data: member } = await db
        .from('memberships')
        .select('user_id')
        .eq('workspace_id', env.workspace.id)
        .eq('user_id', action.user)
        .maybeSingle()
      if (!member)
        return { status: 'skipped', message: 'That person is no longer in the workspace.' }
      await db.from('emails').update({ assigned_to: action.user }).eq('id', email.id)
      return { status: 'ok', message: 'Assigned' }
    }
    case 'set_urgency':
      await db.from('emails').update({ urgency: action.urgency }).eq('id', email.id)
      state.ctx.urgency = action.urgency
      return { status: 'ok', message: `Urgency set to ${action.urgency}` }
    case 'tag': {
      const tags = Array.from(new Set([...email.tags, action.tag]))
      await db.from('emails').update({ tags }).eq('id', email.id)
      email.tags = tags
      return { status: 'ok', message: `Tagged “${action.tag}”` }
    }
    case 'create_task': {
      const due = new Date(Date.now() + action.due_in_days * 86_400_000).toISOString()
      const { error } = await db.from('tasks').insert({
        workspace_id: env.workspace.id,
        email_id: email.id,
        department_id: email.department_id,
        title: renderTemplate(action.title, vars).slice(0, 200),
        due_at: due,
      })
      if (error) throw new StepError('Could not create the task.', true)
      return { status: 'ok', message: `Task created, due in ${action.due_in_days} day(s)` }
    }
    case 'mark_done':
      await db.from('emails').update({ status: 'done' }).eq('id', email.id)
      state.done = true
      return { status: 'ok', message: 'Marked as done' }
    case 'draft_reply': {
      const ai = await aiForWorkspace(deps, env.workspace.id)
      const { text, usage } = await ai.draftReply({
        email: forAi(email, ''),
        instructions: action.instructions,
        businessName: env.workspace.name,
      })
      await recordUsage(db, env.workspace.id, usage)
      const { error } = await db.from('reply_drafts').insert({
        workspace_id: env.workspace.id,
        email_id: email.id,
        body: text.slice(0, 10_000),
        source: ai.mode === 'live' ? 'ai' : 'template',
        rule_id: env.rule.id,
      })
      if (error) throw new StepError('Could not save the draft.', true)
      return {
        status: 'ok',
        message: `Draft saved for approval${ai.mode === 'demo' ? ' (template: AI not configured)' : ''}`,
      }
    }
    case 'auto_reply': {
      if (!env.rule.allow_auto_send || !env.limits.has_auto_send)
        return {
          status: 'skipped',
          message: 'Sending without approval is not allowed for this rule or plan.',
        }
      const body = renderTemplate(action.template, vars)
      const outcome = await deps.sendEmail({
        to: email.from_address,
        subject: `Re: ${email.subject.replace(/^(re:\s*)+/i, '')}`,
        text: body,
      })
      if (outcome === 'not_configured')
        return {
          status: 'skipped',
          message: 'Email sending is not configured (RESEND_API_KEY / EMAIL_FROM).',
        }
      if (outcome === 'failed') throw new StepError('The email provider rejected the reply.', true)
      await db.from('reply_drafts').insert({
        workspace_id: env.workspace.id,
        email_id: email.id,
        body,
        source: 'template',
        rule_id: env.rule.id,
        status: 'sent',
        sent_at: new Date().toISOString(),
      })
      return { status: 'ok', message: `Replied to ${email.from_address}` }
    }
    case 'notify_email': {
      const to =
        action.to === 'department'
          ? env.departments.find((d) => d.id === email.department_id)?.notify_email
          : action.to
      if (!to)
        return {
          status: 'skipped',
          message: 'No notification address (the department has none set).',
        }
      const outcome = await deps.sendEmail({
        to,
        subject: `[MailPilot] ${email.subject}`.slice(0, 200),
        text: `${email.from_name || email.from_address} wrote:\n\n${email.summary ?? email.body_text.slice(0, 500)}\n\nOpen in MailPilot: ${link}`,
      })
      if (outcome === 'not_configured')
        return {
          status: 'skipped',
          message: 'Email sending is not configured (RESEND_API_KEY / EMAIL_FROM).',
        }
      if (outcome === 'failed')
        throw new StepError('The email provider rejected the notification.', true)
      return { status: 'ok', message: `Notified ${to}` }
    }
    case 'notify':
    case 'webhook':
      return deliverToDestination(deps, env, state, action, link)
  }
}

async function deliverToDestination(
  deps: RunDeps,
  env: ActionEnv,
  state: RunState,
  action: Extract<RuleAction, { type: 'notify' | 'webhook' }>,
  link: string,
): Promise<StepOutcome> {
  if (!env.limits.has_outbound_integrations)
    return {
      status: 'skipped',
      message: 'Slack and webhook actions are available on Pro and Business.',
    }
  const { data: dest } = await deps.db
    .from('destinations')
    .select('*')
    .eq('id', action.destination)
    .eq('workspace_id', env.workspace.id)
    .maybeSingle()
  if (!dest) return { status: 'skipped', message: 'That destination no longer exists.' }
  if (!dest.is_active) return { status: 'skipped', message: `${dest.name} is paused.` }
  const key = requireEncryptionKey()
  const url = decryptSecret(dest.url_ciphertext, key)
  const secret = dest.secret_ciphertext ? decryptSecret(dest.secret_ciphertext, key) : null
  const email = state.email
  const payload =
    dest.kind === 'slack'
      ? {
          text: `${action.type === 'notify' && action.message ? `${action.message}\n` : ''}*${email.subject || '(no subject)'}* from ${email.from_name || email.from_address}\n${email.summary ?? ''}\n<${link}|Open in MailPilot>`,
        }
      : {
          event: action.type === 'webhook' ? 'email.processed' : 'email.notify',
          delivery_id: `${env.execution.id}:${action.destination}`,
          message: action.type === 'notify' ? (action.message ?? null) : null,
          email: {
            id: email.id,
            from: { address: email.from_address, name: email.from_name },
            subject: email.subject,
            received_at: email.received_at,
            category: state.ctx.category,
            urgency: state.ctx.urgency,
            sentiment: state.ctx.sentiment,
            summary: email.summary,
            extracted: email.extracted,
            url: link,
          },
        }
  const outcome = await postJson(url, payload, {
    secret,
    idempotencyKey: `${env.execution.id}:${action.destination}`,
    fetchImpl: deps.fetchImpl,
  })
  await deps.db
    .from('destinations')
    .update(
      outcome.ok
        ? { last_success_at: new Date().toISOString(), last_error: null }
        : { last_error: outcome.error },
    )
    .eq('id', dest.id)
  if (!outcome.ok) throw new StepError(`${dest.name}: ${outcome.error}`, outcome.retryable)
  return { status: 'ok', message: `Delivered to ${dest.name} (HTTP ${outcome.status})` }
}

async function aiForWorkspace(deps: RunDeps, workspaceId: string): Promise<MailAi> {
  if (deps.ai.mode === 'demo') return deps.ai
  const { data } = await deps.db.rpc('consume_ai_call', { ws: workspaceId })
  return data?.[0]?.allowed ? deps.ai : createDemoAi()
}

async function classify(
  deps: RunDeps,
  workspaceId: string,
  categories: Tables['categories']['Row'][],
  email: Email,
  attachmentText: string,
): Promise<{ result: Classification; mode: 'live' | 'demo'; note?: string }> {
  const ai = await aiForWorkspace(deps, workspaceId)
  const options = categories.map((c) => ({
    key: c.key,
    name: c.name,
    description: c.description,
    keywords: c.keywords,
  }))
  const { result, usage } = await ai.classify(options, forAi(email, attachmentText))
  await recordUsage(deps.db, workspaceId, usage)
  const note =
    deps.ai.mode === 'live' && ai.mode === 'demo'
      ? 'Monthly AI allowance used: keyword rules were used instead'
      : undefined
  return { result, mode: ai.mode, note }
}

async function recordUsage(db: Admin, workspaceId: string, usage: AiUsage) {
  if (usage.inputTokens + usage.outputTokens === 0) return
  await db.rpc('record_ai_tokens', {
    ws: workspaceId,
    p_input_tokens: usage.inputTokens,
    p_output_tokens: usage.outputTokens,
  })
}

function forAi(email: Email, attachmentText: string) {
  return {
    from: email.from_address,
    fromName: email.from_name,
    subject: email.subject,
    body: email.body_text,
    attachmentText,
  }
}

async function loadContext(db: Admin, execution: Execution) {
  const { data: email } = await db
    .from('emails')
    .select('*')
    .eq('id', execution.email_id!)
    .maybeSingle()
  if (!email) return null
  const [workspace, categories, departments, rules, attachments, steps] = await Promise.all([
    db.from('workspaces').select('*, plan_limits(*)').eq('id', email.workspace_id).single(),
    db
      .from('categories')
      .select('*')
      .eq('workspace_id', email.workspace_id)
      .eq('is_archived', false)
      .order('name'),
    db.from('departments').select('*').eq('workspace_id', email.workspace_id),
    db
      .from('rules')
      .select('*')
      .eq('workspace_id', email.workspace_id)
      .eq('is_enabled', true)
      .order('priority')
      .order('created_at'),
    db.from('attachments').select('*').eq('email_id', email.id).order('created_at'),
    db
      .from('execution_steps')
      .select('step_key')
      .eq('execution_id', execution.id)
      .eq('status', 'ok'),
  ])
  if (workspace.error || !workspace.data?.plan_limits)
    throw new StepError('Workspace not found.', false)
  const { plan_limits: limits, ...ws } = workspace.data
  return {
    email,
    workspace: ws,
    limits,
    categories: categories.data ?? [],
    departments: departments.data ?? [],
    rules: rules.data ?? [],
    attachments: attachments.data ?? [],
    completed: new Set((steps.data ?? []).map((s) => s.step_key)),
  }
}

async function reloadEmail(db: Admin, id: string): Promise<Email> {
  const { data, error } = await db.from('emails').select('*').eq('id', id).single()
  if (error || !data) throw new StepError('The email no longer exists.', false)
  return data
}

async function recordStep(
  db: Admin,
  execution: Execution,
  key: string,
  kind: string,
  name: string,
  status: 'ok' | 'skipped' | 'error',
  message: string,
  detail: Record<string, unknown>,
  durationMs: number,
) {
  const { error } = await db.from('execution_steps').insert({
    execution_id: execution.id,
    workspace_id: execution.workspace_id,
    attempt: execution.attempts,
    step_key: key,
    kind,
    name: name.slice(0, 200),
    status,
    message: message.slice(0, 2000),
    detail: detail as NonNullable<Json>,
    duration_ms: durationMs,
  })
  if (error && error.code !== '23505') throw new StepError('Could not record the run log.', true)
}
