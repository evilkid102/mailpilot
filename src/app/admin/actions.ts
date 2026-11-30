'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok, toActionError, type ActionResult } from '@/lib/actions/result'
import { requirePlatformAdmin } from '@/lib/auth/dal'
import { createAdminClient } from '@/lib/supabase/admin'

const uuid = z.string().uuid()

async function adminAction(
  name: string,
  fn: (adminId: string) => Promise<ActionResult>,
): Promise<ActionResult> {
  try {
    const admin = await requirePlatformAdmin()
    return await fn(admin.id)
  } catch (err) {
    return toActionError(err, name)
  }
}

export async function setWorkspacePlan(workspaceId: string, plan: unknown) {
  return adminAction('admin.plan', async (adminId) => {
    const nextPlan = z.enum(['free', 'pro', 'business']).parse(plan)
    const db = createAdminClient()
    const { error } = await db
      .from('workspaces')
      .update({ plan: nextPlan })
      .eq('id', uuid.parse(workspaceId))
    if (error) throw error
    await db.from('activity_log').insert({
      workspace_id: workspaceId,
      actor_id: adminId,
      action: 'admin.plan_changed',
      metadata: { plan: nextPlan },
    })
    revalidatePath('/admin')
    return ok()
  })
}

export async function setWorkspaceStatus(workspaceId: string, status: unknown) {
  return adminAction('admin.status', async (adminId) => {
    const next = z.enum(['active', 'suspended']).parse(status)
    const db = createAdminClient()
    const { data: ws } = await db
      .from('workspaces')
      .select('is_demo')
      .eq('id', uuid.parse(workspaceId))
      .single()
    if (ws?.is_demo && next === 'suspended')
      return fail('forbidden', 'Suspend the demo by unsetting DEMO_USER_* instead.')
    const { error } = await db.from('workspaces').update({ status: next }).eq('id', workspaceId)
    if (error) throw error
    await db.from('activity_log').insert({
      workspace_id: workspaceId,
      actor_id: adminId,
      action: `admin.workspace_${next}`,
    })
    revalidatePath('/admin')
    return ok()
  })
}
