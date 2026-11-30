import 'server-only'
import type { Json } from '@/lib/supabase/database.types'
import { createClient } from '@/lib/supabase/server'

interface ActivityInput {
  workspaceId: string
  actorId: string
  action: string
  metadata?: Record<string, Json>
}

export async function logActivity(input: ActivityInput): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from('activity_log').insert({
    workspace_id: input.workspaceId,
    actor_id: input.actorId,
    action: input.action,
    metadata: input.metadata ?? {},
  })
  if (error) console.error(`[activity] failed to record ${input.action}: ${error.code}`)
}
