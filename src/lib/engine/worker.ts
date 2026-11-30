import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'
import { runExecution, type RunDeps } from './runner'

const BATCH_SIZE = 10

export interface WorkerSummary {
  processed: number
  succeeded: number
  retrying: number
  dead: number
}

/**
 * One pass of the queue: claim due runs (row-locked; concurrent workers never pick the same run),
 * execute each, and record the outcome (success, retry with backoff, or dead-letter).
 */
export async function runWorker(
  deps: RunDeps & { db: SupabaseClient<Database> },
): Promise<WorkerSummary> {
  const summary: WorkerSummary = { processed: 0, succeeded: 0, retrying: 0, dead: 0 }
  const { data: runs, error } = await deps.db.rpc('claim_executions', { p_limit: BATCH_SIZE })
  if (error) throw error
  for (const run of runs ?? []) {
    let result
    try {
      result = await runExecution(deps, run)
    } catch (err) {
      console.error('[worker] run crashed', err instanceof Error ? err.message : err)
      result = { ok: false, error: 'The run crashed unexpectedly.', final: false }
    }
    const { data: outcome, error: completeError } = await deps.db.rpc('complete_execution', {
      p_execution: run.id,
      p_ok: result.ok,
      p_error: result.error ?? undefined,
      p_final: result.final ?? false,
    })
    if (completeError) throw completeError
    summary.processed++
    if (outcome === 'succeeded') summary.succeeded++
    else if (outcome === 'failed') summary.retrying++
    else if (outcome === 'dead') summary.dead++
  }
  return summary
}
