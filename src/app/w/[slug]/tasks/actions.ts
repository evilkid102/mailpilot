'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { createClient } from '@/lib/supabase/server'

export async function setTaskDone(slug: string, taskId: string, isDone: boolean) {
  return runWorkspaceAction(slug, 'tasks.toggle', async (ctx) => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('tasks')
      .update({
        status: isDone ? 'done' : 'open',
        completed_at: isDone ? new Date().toISOString() : null,
      })
      .eq('id', z.string().uuid().parse(taskId))
      .eq('workspace_id', ctx.workspace.id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) return fail('not_found', 'Task not found.')
    revalidatePath(`/w/${slug}`, 'layout')
    return ok()
  })
}
