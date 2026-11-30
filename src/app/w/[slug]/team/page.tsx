import { formatRelativeTime } from '@/lib/shared'
import type { Metadata } from 'next'
import { PageHeader } from '@/components/app/page-header'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { listMembers } from '@/lib/data/members'
import { formatLimit } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import { InviteDialog, MemberActions, RevokeInviteButton } from './team-controls'

export const metadata: Metadata = { title: 'Team' }

const ROLE_COPY = {
  owner: 'Full control, including billing and deleting the workspace.',
  admin: 'Manages rules, mailboxes, integrations, the team and settings.',
  member: 'Triages emails, approves and sends replies, completes tasks, retries failed runs.',
} as const

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const [members, { data: invites }] = await Promise.all([
    listMembers(ctx),
    supabase
      .from('invitations')
      .select('id, email, role, expires_at, created_at')
      .eq('workspace_id', ctx.workspace.id)
      .is('accepted_at', null)
      .order('created_at', { ascending: false }),
  ])
  const canManage = can(ctx.role, 'team.manage') && !ctx.workspace.is_demo
  const pending = (invites ?? []).filter((i) => new Date(i.expires_at) > new Date())

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Team"
        description={`${members.length + pending.length} of ${formatLimit(ctx.limits.seats)} seats used on the ${ctx.workspace.plan} plan.`}
        actions={canManage ? <InviteDialog slug={slug} canInviteAdmin /> : undefined}
      />
      {ctx.workspace.is_demo && (
        <p className="border-border bg-surface-muted text-muted-foreground mb-4 rounded-md border px-3 py-2 text-[13px]">
          Team management is disabled in the shared demo.
        </p>
      )}

      <Card>
        <ul className="divide-border divide-y">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-5 py-3.5">
              <Avatar name={m.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">
                  {m.name}
                  {m.id === ctx.user.id && (
                    <span className="text-muted-foreground ml-1.5">(you)</span>
                  )}
                </p>
                <p className="text-muted-foreground truncate text-[12.5px]">{m.email}</p>
              </div>
              <Badge
                tone={m.role === 'owner' ? 'accent' : m.role === 'admin' ? 'violet' : 'neutral'}
                title={ROLE_COPY[m.role]}
                className="capitalize"
              >
                {m.role}
              </Badge>
              {canManage && m.role !== 'owner' && m.id !== ctx.user.id && (
                <MemberActions
                  slug={slug}
                  member={{ id: m.id, name: m.name, role: m.role }}
                  canPromote
                />
              )}
            </li>
          ))}
        </ul>
      </Card>

      {pending.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Pending invitations</CardTitle>
          </CardHeader>
          <ul className="divide-border border-border divide-y border-t">
            {pending.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{i.email}</p>
                  <p className="text-muted-foreground text-[12px]">
                    Invited {formatRelativeTime(i.created_at)} · expires{' '}
                    {formatRelativeTime(i.expires_at)}
                  </p>
                </div>
                <Badge className="capitalize">{i.role}</Badge>
                {canManage && (
                  <RevokeInviteButton slug={slug} invitationId={i.id} email={i.email} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {(Object.keys(ROLE_COPY) as Array<keyof typeof ROLE_COPY>).map((role) => (
          <div key={role} className="border-border rounded-lg border p-4">
            <p className="text-[13px] font-semibold capitalize">{role}</p>
            <p className="text-muted-foreground mt-1 text-[12.5px]">{ROLE_COPY[role]}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
