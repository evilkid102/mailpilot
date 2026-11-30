'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok, type ActionResult } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { AiError, getAi, REWRITE_STYLES, type RewriteStyle } from '@/lib/ai'
import { createDemoAi } from '@/lib/ai/demo'
import type { WorkspaceContext } from '@/lib/auth/dal'
import { sendEmail } from '@/lib/email/sender'
import { processQueueNow } from '@/lib/engine/process-now'
import { limiters } from '@/lib/rate-limit'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/supabase/database.types'
import { draftSchema } from '@/lib/validation'

const uuid = z.string().uuid()

function refresh(slug: string, emailId?: string) {
  revalidatePath(`/w/${slug}`, 'layout')
  if (emailId) revalidatePath(`/w/${slug}/inbox/${emailId}`)
}

async function ownEmail(ctx: WorkspaceContext, emailId: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('emails')
    .select('*')
    .eq('id', uuid.parse(emailId))
    .eq('workspace_id', ctx.workspace.id)
    .maybeSingle()
  return data
}

const triageSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  status: z.enum(['needs_review', 'routed', 'done']).optional(),
})

export async function updateTriage(slug: string, emailId: string, input: unknown) {
  return runWorkspaceAction(slug, 'emails.triage', async (ctx) => {
    const values = triageSchema.parse(input)
    if (!(await ownEmail(ctx, emailId))) return fail('not_found', 'Email not found.')
    const supabase = await createClient()
    const patch: Database['public']['Tables']['emails']['Update'] = {}
    if (values.categoryId !== undefined)
      Object.assign(patch, { category_id: values.categoryId, classification_source: 'manual' })
    if (values.departmentId !== undefined)
      Object.assign(patch, {
        department_id: values.departmentId,
        ...(values.departmentId && !values.status ? { status: 'routed' } : {}),
      })
    if (values.assignedTo !== undefined) patch.assigned_to = values.assignedTo
    if (values.status) patch.status = values.status
    const { error } = await supabase
      .from('emails')
      .update(patch)
      .eq('id', emailId)
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    refresh(slug, emailId)
    return ok()
  })
}

export async function rerunAutomation(slug: string, emailId: string) {
  return runWorkspaceAction(slug, 'emails.rerun', async (ctx) => {
    if (!(await ownEmail(ctx, emailId))) return fail('not_found', 'Email not found.')
    const supabase = await createClient()
    const { error } = await supabase.rpc('rerun_email', { p_email: emailId })
    if (error) throw error
    await processQueueNow()
    refresh(slug, emailId)
    return ok()
  })
}

async function aiForUser(ctx: WorkspaceContext) {
  if (!limiters.ai.check(`ai:${ctx.user.id}`).allowed)
    return { error: fail('rate_limited', 'Too many AI requests. Try again in a minute.') }
  const ai = getAi()
  if (ai.mode === 'demo') return { ai }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('consume_ai_call', { ws: ctx.workspace.id })
  if (error) throw error
  if (!data?.[0]?.allowed)
    return {
      error: fail('upgrade_required', 'This month’s AI allowance for your plan is used up.'),
    }
  return { ai }
}

export async function generateDraft(
  slug: string,
  emailId: string,
  instructions: string,
): Promise<ActionResult<{ mode: 'live' | 'demo' }>> {
  return runWorkspaceAction(slug, 'drafts.generate', async (ctx) => {
    const email = await ownEmail(ctx, emailId)
    if (!email) return fail('not_found', 'Email not found.')
    const got = await aiForUser(ctx)
    if (got.error) return got.error
    try {
      const { text, usage } = await got.ai.draftReply({
        email: {
          from: email.from_address,
          fromName: email.from_name,
          subject: email.subject,
          body: email.body_text,
          attachmentText: '',
        },
        instructions: z.string().trim().max(500).parse(instructions),
        businessName: ctx.workspace.name,
      })
      const supabase = await createClient()
      if (usage.inputTokens)
        await supabase.rpc('record_ai_tokens', {
          ws: ctx.workspace.id,
          p_input_tokens: usage.inputTokens,
          p_output_tokens: usage.outputTokens,
        })
      const { error } = await supabase.from('reply_drafts').insert({
        workspace_id: ctx.workspace.id,
        email_id: email.id,
        body: text.slice(0, 10_000),
        source: got.ai.mode === 'live' ? 'ai' : 'manual',
      })
      if (error) throw error
      refresh(slug, emailId)
      return ok({ mode: got.ai.mode })
    } catch (err) {
      if (err instanceof AiError) return fail('unknown', err.userMessage)
      throw err
    }
  })
}

export async function rewriteDraft(slug: string, text: string, style: RewriteStyle) {
  return runWorkspaceAction(slug, 'drafts.rewrite', async (ctx) => {
    const body = z.string().trim().min(1).max(10_000).parse(text)
    const s = z.enum(Object.keys(REWRITE_STYLES) as [RewriteStyle, ...RewriteStyle[]]).parse(style)
    const got = await aiForUser(ctx)
    if (got.error) return got.error
    try {
      const { text: out } = await (got.ai ?? createDemoAi()).rewrite(body, s)
      return ok({ text: out, mode: got.ai.mode })
    } catch (err) {
      if (err instanceof AiError) return fail('unknown', err.userMessage)
      throw err
    }
  })
}

export async function saveDraft(slug: string, draftId: string, input: unknown) {
  return runWorkspaceAction(slug, 'drafts.save', async (ctx) => {
    const { body } = draftSchema.parse(input)
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('reply_drafts')
      .update({ body })
      .eq('id', uuid.parse(draftId))
      .eq('workspace_id', ctx.workspace.id)
      .select('email_id')
      .maybeSingle()
    if (error) throw error
    if (!data) return fail('not_found', 'Draft not found.')
    refresh(slug, data.email_id)
    return ok()
  })
}

export async function setDraftStatus(
  slug: string,
  draftId: string,
  status: 'approved' | 'rejected' | 'pending_approval',
) {
  return runWorkspaceAction(slug, 'drafts.status', async (ctx) => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('reply_drafts')
      .update({ status: z.enum(['approved', 'rejected', 'pending_approval']).parse(status) })
      .eq('id', uuid.parse(draftId))
      .eq('workspace_id', ctx.workspace.id)
      .select('email_id')
      .maybeSingle()
    if (error) throw error
    if (!data) return fail('not_found', 'Draft not found.')
    refresh(slug, data.email_id)
    return ok()
  })
}

/**
 * Sends an approved draft through the configured email provider. Only approved drafts can be
 * sent; the sent/failed state is written by the service role (people cannot mark drafts sent).
 */
export async function sendDraft(
  slug: string,
  draftId: string,
  opts: { sentElsewhere?: boolean } = {},
) {
  return runWorkspaceAction(slug, 'drafts.send', async (ctx) => {
    const supabase = await createClient()
    const { data: draft } = await supabase
      .from('reply_drafts')
      .select('*, emails(id, from_address, subject)')
      .eq('id', uuid.parse(draftId))
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!draft || !draft.emails) return fail('not_found', 'Draft not found.')
    if (draft.status !== 'approved') return fail('conflict', 'Approve the draft before sending it.')
    const db = createAdminClient()
    if (!opts.sentElsewhere) {
      const outcome = await sendEmail({
        to: draft.emails.from_address,
        subject: `Re: ${draft.emails.subject.replace(/^(re:\s*)+/i, '')}`,
        text: draft.body,
      })
      if (outcome === 'not_configured')
        return fail(
          'not_configured',
          'Email sending is not configured (RESEND_API_KEY and EMAIL_FROM). Copy the reply into your mail app, then mark it as sent.',
        )
      if (outcome === 'failed') {
        await db
          .from('reply_drafts')
          .update({ status: 'failed', error: 'The email provider rejected the message.' })
          .eq('id', draft.id)
        refresh(slug, draft.email_id)
        return fail('unknown', 'The email provider rejected the message. Try again shortly.')
      }
    }
    await db
      .from('reply_drafts')
      .update({ status: 'sent', sent_at: new Date().toISOString(), error: null })
      .eq('id', draft.id)
    await db.from('activity_log').insert({
      workspace_id: ctx.workspace.id,
      actor_id: ctx.user.id,
      action: 'draft.sent',
      metadata: { to: draft.emails.from_address, manual: Boolean(opts.sentElsewhere) },
    })
    refresh(slug, draft.email_id)
    return ok()
  })
}
