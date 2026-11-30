'use server'

import { checkLimit } from '@/lib/shared'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { logActivity } from '@/lib/activity'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { sendEmail } from '@/lib/email/sender'
import { publicEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'
import { inviteSchema } from '@/lib/validation'

const uuid = z.string().uuid()
const roleSchema = z.enum(['admin', 'member'])

export async function inviteMember(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'team.invite', async (ctx) => {
    assertCan(ctx, 'team.manage')
    const values = inviteSchema.parse(input)

    const supabase = await createClient()
    const [{ count: members }, { count: pending }] = await Promise.all([
      supabase
        .from('memberships')
        .select('user_id', { count: 'exact', head: true })
        .eq('workspace_id', ctx.workspace.id),
      supabase
        .from('invitations')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', ctx.workspace.id)
        .is('accepted_at', null)
        .gt('expires_at', new Date().toISOString()),
    ])
    const seats = checkLimit((members ?? 0) + (pending ?? 0), ctx.limits.seats)
    if (!seats.allowed)
      return fail(
        'upgrade_required',
        `Your plan includes ${seats.limit} seat${seats.limit === 1 ? '' : 's'}. Upgrade to invite more teammates.`,
      )

    const { data: invitation, error } = await supabase
      .from('invitations')
      .insert({
        workspace_id: ctx.workspace.id,
        email: values.email,
        role: values.role,
        invited_by: ctx.user.id,
      })
      .select('token')
      .single()
    if (error?.code === '23505')
      return fail('conflict', 'This person already has a pending invitation.', {
        email: 'Already invited',
      })
    if (error) throw error

    const link = `${publicEnv.appUrl}/invite/${invitation.token}`
    const delivery = await sendEmail({
      to: values.email,
      subject: `${ctx.user.fullName || 'A teammate'} invited you to ${ctx.workspace.name} on MailPilot`,
      text: `You've been invited to join ${ctx.workspace.name} on MailPilot.\n\nAccept the invitation: ${link}\n\nThis link expires in 7 days.`,
    })
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'member.invited',
      metadata: { email: values.email, role: values.role },
    })
    revalidatePath(`/w/${slug}/team`)
    return ok({ link, emailed: delivery === 'sent' })
  })
}

export async function revokeInvitation(slug: string, invitationId: string) {
  return runWorkspaceAction(slug, 'team.revoke', async (ctx) => {
    assertCan(ctx, 'team.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('invitations')
      .delete()
      .eq('id', uuid.parse(invitationId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/team`)
    return ok()
  })
}

export async function changeRole(slug: string, userId: string, role: unknown) {
  return runWorkspaceAction(slug, 'team.role', async (ctx) => {
    assertCan(ctx, 'team.manage')
    const nextRole = roleSchema.parse(role)
    if (userId === ctx.user.id) return fail('forbidden', 'You can’t change your own role.')
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('memberships')
      .update({ role: nextRole })
      .eq('workspace_id', ctx.workspace.id)
      .eq('user_id', uuid.parse(userId))
      .select('user_id')
    if (error) throw error
    if (!data.length) return fail('forbidden', 'You can’t change this member’s role.')
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'member.role_changed',
      metadata: { role: nextRole },
    })
    revalidatePath(`/w/${slug}/team`)
    return ok()
  })
}

export async function removeMember(slug: string, userId: string) {
  return runWorkspaceAction(slug, 'team.remove', async (ctx) => {
    if (userId !== ctx.user.id) assertCan(ctx, 'team.manage')
    if (ctx.workspace.is_demo)
      return fail('forbidden', 'This action is disabled in the demo workspace.')
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('memberships')
      .delete()
      .eq('workspace_id', ctx.workspace.id)
      .eq('user_id', userId)
      .select('user_id')
    if (error) throw error
    if (!data.length) return fail('forbidden', 'You can’t remove this member.')
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'member.removed',
    })
    revalidatePath(`/w/${slug}/team`)
    return ok({ removedSelf: userId === ctx.user.id })
  })
}
