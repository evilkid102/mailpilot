import type { ReactNode } from 'react'
import { AppShell } from '@/components/app/app-shell'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { features } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const ws = ctx.workspace.id
  const head = { count: 'exact' as const, head: true }

  const [review, drafts, failed, tasks, { data: activity }] = await Promise.all([
    supabase
      .from('emails')
      .select('id', head)
      .eq('workspace_id', ws)
      .in('status', ['needs_review', 'failed']),
    supabase
      .from('reply_drafts')
      .select('id', head)
      .eq('workspace_id', ws)
      .eq('status', 'pending_approval'),
    supabase.from('executions').select('id', head).eq('workspace_id', ws).eq('status', 'dead'),
    supabase.from('tasks').select('id', head).eq('workspace_id', ws).eq('status', 'open'),
    supabase
      .from('activity_log')
      .select('id, action, metadata, created_at, actor_id')
      .eq('workspace_id', ws)
      .order('created_at', { ascending: false })
      .limit(20),
  ])

  return (
    <AppShell
      workspace={{
        name: ctx.workspace.name,
        slug,
        plan: ctx.workspace.plan,
        isDemo: ctx.workspace.is_demo,
      }}
      user={{ id: ctx.user.id, name: ctx.user.fullName || ctx.user.email, email: ctx.user.email }}
      counts={{
        review: review.count ?? 0,
        drafts: drafts.count ?? 0,
        failed: failed.count ?? 0,
        tasks: tasks.count ?? 0,
      }}
      aiMode={features.ai ? 'live' : 'demo'}
      notifications={(activity ?? [])
        .filter((a) => a.actor_id !== ctx.user.id)
        .slice(0, 12)
        .map((a) => ({
          id: a.id,
          action: a.action,
          createdAt: a.created_at,
          metadata: (a.metadata ?? {}) as Record<string, unknown>,
        }))}
    >
      {children}
    </AppShell>
  )
}
