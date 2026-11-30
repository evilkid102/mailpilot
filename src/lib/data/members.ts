import 'server-only'
import type { WorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'

export async function listMembers(ctx: WorkspaceContext) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('memberships')
    .select('user_id, role, profiles!memberships_user_id_profiles_fkey(full_name, email)')
    .eq('workspace_id', ctx.workspace.id)
  if (error) throw error
  return data.map((m) => ({
    id: m.user_id,
    role: m.role,
    name: m.profiles?.full_name || m.profiles?.email || 'Unknown',
    email: m.profiles?.email ?? '',
  }))
}

export type Member = Awaited<ReturnType<typeof listMembers>>[number]
