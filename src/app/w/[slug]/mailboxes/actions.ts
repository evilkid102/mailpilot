'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { processQueueNow } from '@/lib/engine/process-now'
import { publicEnv } from '@/lib/env'
import { ingestEmail } from '@/lib/inbound/ingest'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { mailboxSchema, testEmailSchema } from '@/lib/validation'

const uuid = z.string().uuid()
const inboundUrl = (token: string) => `${publicEnv.appUrl}/api/inbound/${token}`

export async function createMailbox(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'mailboxes.create', async (ctx) => {
    assertCan(ctx, 'mailboxes.manage')
    const values = mailboxSchema.parse(input)
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('mailboxes')
      .insert({
        workspace_id: ctx.workspace.id,
        name: values.name,
        address: values.address || null,
      })
      .select('id')
      .single()
    if (error) throw error
    const { data: token, error: tokenError } = await supabase.rpc('rotate_inbound_token', {
      p_mailbox: data.id,
    })
    if (tokenError) throw tokenError
    revalidatePath(`/w/${slug}`, 'layout')
    return ok({ id: data.id, url: inboundUrl(token) })
  })
}

export async function rotateMailboxUrl(slug: string, mailboxId: string) {
  return runWorkspaceAction(slug, 'mailboxes.rotate', async (ctx) => {
    assertCan(ctx, 'mailboxes.manage')
    const supabase = await createClient()
    const { data: token, error } = await supabase.rpc('rotate_inbound_token', {
      p_mailbox: uuid.parse(mailboxId),
    })
    if (error) throw error
    revalidatePath(`/w/${slug}/mailboxes`)
    return ok({ url: inboundUrl(token) })
  })
}

export async function setMailboxPaused(slug: string, mailboxId: string, paused: boolean) {
  return runWorkspaceAction(slug, 'mailboxes.pause', async (ctx) => {
    assertCan(ctx, 'mailboxes.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('mailboxes')
      .update({ status: paused ? 'paused' : 'active' })
      .eq('id', uuid.parse(mailboxId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/mailboxes`)
    return ok()
  })
}

export async function deleteMailbox(slug: string, mailboxId: string) {
  return runWorkspaceAction(slug, 'mailboxes.delete', async (ctx) => {
    assertCan(ctx, 'mailboxes.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('mailboxes')
      .delete()
      .eq('id', uuid.parse(mailboxId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}`, 'layout')
    return ok()
  })
}

/**
 * Injects an email through the same ingestion path as the webhook, then processes the queue so the
 * result is visible straight away. Lets people (and the public demo) see the automation work.
 */
export async function sendTestEmail(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'mailboxes.test', async (ctx) => {
    const values = testEmailSchema.parse(input)
    const supabase = await createClient()
    const { data: mailbox } = await supabase
      .from('mailboxes')
      .select('id, status')
      .eq('id', values.mailboxId)
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!mailbox) return fail('not_found', 'Mailbox not found.')
    if (mailbox.status === 'paused')
      return fail('conflict', 'This mailbox is paused. Resume it first.')
    const result = await ingestEmail(createAdminClient(), mailbox.id, {
      messageId: `<test-${crypto.randomUUID()}@mailpilot>`,
      threadKey: null,
      fromAddress: values.fromAddress,
      fromName: values.fromName,
      to: [],
      subject: values.subject,
      bodyText: values.body,
      receivedAt: new Date().toISOString(),
      attachments: [],
    })
    if (result.status === 'over_limit')
      return fail(
        'upgrade_required',
        'This month’s email allowance is used up. The email was saved for review but not automated.',
      )
    if (result.status !== 'queued') return fail('conflict', 'The email could not be queued.')
    await processQueueNow()
    revalidatePath(`/w/${slug}`, 'layout')
    return ok({ emailId: result.emailId })
  })
}
