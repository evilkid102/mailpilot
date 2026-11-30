'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { logActivity } from '@/lib/activity'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan, type WorkspaceContext } from '@/lib/auth/dal'
import { ruleMatches, ruleSchema, type RuleAction } from '@/lib/engine/rules'
import { createClient } from '@/lib/supabase/server'

const uuid = z.string().uuid()

async function assertReferences(ctx: WorkspaceContext, actions: RuleAction[]) {
  const supabase = await createClient()
  const ids = (type: RuleAction['type'], key: string) =>
    actions.filter((a) => a.type === type).map((a) => (a as Record<string, string>)[key]!)
  const checks: Array<[string, string[], string]> = [
    ['departments', ids('route', 'department'), 'department'],
    [
      'destinations',
      [...ids('notify', 'destination'), ...ids('webhook', 'destination')],
      'integration',
    ],
  ]
  for (const [table, list, label] of checks) {
    if (list.length === 0) continue
    const { count } = await supabase
      .from(table as 'departments')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', ctx.workspace.id)
      .in('id', list)
    if ((count ?? 0) !== new Set(list).size) return `A selected ${label} no longer exists.`
  }
  const people = ids('assign', 'user')
  if (people.length) {
    const { count } = await supabase
      .from('memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('workspace_id', ctx.workspace.id)
      .in('user_id', people)
    if ((count ?? 0) !== new Set(people).size)
      return 'A selected teammate is no longer in the workspace.'
  }
  return null
}

function toColumns(v: z.output<typeof ruleSchema>) {
  return {
    name: v.name,
    is_enabled: v.isEnabled,
    priority: v.priority,
    match: v.match,
    conditions: v.conditions,
    actions: v.actions,
    stop_processing: v.stopProcessing,
    allow_auto_send: v.allowAutoSend,
  }
}

export async function saveRule(slug: string, ruleId: string | null, input: unknown) {
  return runWorkspaceAction(slug, 'rules.save', async (ctx) => {
    assertCan(ctx, 'automation.manage')
    const values = ruleSchema.parse(input)
    const problem = await assertReferences(ctx, values.actions)
    if (problem) return fail('validation', problem)
    const supabase = await createClient()
    if (ruleId) {
      const { data, error } = await supabase
        .from('rules')
        .update(toColumns(values))
        .eq('id', uuid.parse(ruleId))
        .eq('workspace_id', ctx.workspace.id)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) return fail('not_found', 'Rule not found.')
      revalidatePath(`/w/${slug}/rules`)
      return ok({ id: data.id })
    }
    const { data, error } = await supabase
      .from('rules')
      .insert({ ...toColumns(values), workspace_id: ctx.workspace.id, created_by: ctx.user.id })
      .select('id')
      .single()
    if (error) throw error
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'rule.created',
      metadata: { name: values.name },
    })
    revalidatePath(`/w/${slug}/rules`)
    return ok({ id: data.id })
  })
}

export async function setRuleEnabled(slug: string, ruleId: string, isEnabled: boolean) {
  return runWorkspaceAction(slug, 'rules.toggle', async (ctx) => {
    assertCan(ctx, 'automation.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('rules')
      .update({ is_enabled: isEnabled })
      .eq('id', uuid.parse(ruleId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/rules`)
    return ok()
  })
}

export async function deleteRule(slug: string, ruleId: string) {
  return runWorkspaceAction(slug, 'rules.delete', async (ctx) => {
    assertCan(ctx, 'automation.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('rules')
      .delete()
      .eq('id', uuid.parse(ruleId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/rules`)
    return ok()
  })
}

export async function testRule(slug: string, input: unknown, emailId: string) {
  return runWorkspaceAction(slug, 'rules.test', async (ctx) => {
    const values = ruleSchema.pick({ match: true, conditions: true }).parse(input)
    const supabase = await createClient()
    const { data: email } = await supabase
      .from('emails')
      .select(
        'from_address, subject, body_text, urgency, sentiment, mailbox_id, categories(key), attachments(kind)',
      )
      .eq('id', uuid.parse(emailId))
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!email) return fail('not_found', 'Email not found.')
    const result = ruleMatches(
      { match: values.match ?? 'all', conditions: values.conditions ?? [] },
      {
        category: email.categories?.key ?? null,
        from: email.from_address,
        subject: email.subject,
        body: email.body_text,
        urgency: email.urgency,
        sentiment: email.sentiment,
        attachmentKinds: email.attachments.map((a) => a.kind),
        mailbox: email.mailbox_id,
      },
    )
    return ok(result)
  })
}
