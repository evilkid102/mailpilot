import 'server-only'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { MemberRole, PlanLimits, Workspace } from '@/lib/supabase/types'
import { can, isBlockedInDemo, type Capability } from './permissions'

export interface CurrentUser {
  id: string
  email: string
  fullName: string
  isPlatformAdmin: boolean
}

export interface WorkspaceContext {
  user: CurrentUser
  workspace: Workspace
  role: MemberRole
  limits: PlanLimits
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, is_platform_admin')
    .eq('id', data.user.id)
    .single()

  return {
    id: data.user.id,
    email: data.user.email ?? '',
    fullName: profile?.full_name ?? '',
    isPlatformAdmin: profile?.is_platform_admin ?? false,
  }
})

export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : '/login')
  return user
}

/**
 * Resolves the workspace for a URL slug and the caller's role in it. RLS hides workspaces the user
 * isn't a member of, so a non-member gets a 404 (we don't reveal that the workspace exists).
 */
export const getWorkspaceContext = cache(async (slug: string): Promise<WorkspaceContext> => {
  const user = await requireUser(`/w/${slug}`)
  const supabase = await createClient()

  const { data: workspace } = await supabase
    .from('workspaces')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (!workspace) notFound()

  const [{ data: membership }, { data: limits }] = await Promise.all([
    supabase
      .from('memberships')
      .select('role')
      .eq('workspace_id', workspace.id)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase.from('plan_limits').select('*').eq('plan', workspace.plan).single(),
  ])
  // Platform admins can read workspaces via RLS but are not members; keep them out of the app UI.
  if (!membership || !limits) notFound()

  return { user, workspace, role: membership.role, limits }
})

export class PermissionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PermissionError'
  }
}

export function assertCan(ctx: WorkspaceContext, capability: Capability): void {
  if (ctx.workspace.is_demo && isBlockedInDemo(capability)) {
    throw new PermissionError('This action is disabled in the demo workspace. Sign up to try it.')
  }
  if (!can(ctx.role, capability)) {
    throw new PermissionError('You do not have permission to do that.')
  }
}

export async function requirePlatformAdmin(): Promise<CurrentUser> {
  const user = await requireUser('/admin')
  if (!user.isPlatformAdmin) notFound()
  return user
}
