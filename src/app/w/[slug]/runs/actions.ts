'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { createClient } from '@/lib/supabase/server'
import { processQueueNow } from '@/lib/engine/process-now'

export async function retryRun(slug: string, runId: string) {
  return runWorkspaceAction(slug, 'runs.retry', async (ctx) => {
    const supabase = await createClient()
    const { error } = await supabase.rpc('retry_execution', {
      p_execution: z.string().uuid().parse(runId),
    })
    if (error) throw error
    await processQueueNow()
    const { data } = await supabase
      .from('executions')
      .select('status, error')
      .eq('id', runId)
      .eq('workspace_id', ctx.workspace.id)
      .single()
    revalidatePath(`/w/${slug}`, 'layout')
    if (data?.status === 'dead') return fail('conflict', data.error ?? 'The run failed again.')
    return ok()
  })
}
