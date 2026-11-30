import { formatRelativeTime } from '@/lib/shared'
import { Hash, Plug, Webhook } from 'lucide-react'
import type { Metadata } from 'next'
import { PageHeader } from '@/components/app/page-header'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can, isBlockedInDemo } from '@/lib/auth/permissions'
import { features } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'
import { DestinationActions, NewDestinationDialog } from './integration-controls'

export const metadata: Metadata = { title: 'Integrations' }

export default async function IntegrationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const { data: destinations, error } = await supabase
    .from('destinations')
    .select('id, kind, name, url_hint, is_active, last_success_at, last_error')
    .eq('workspace_id', ctx.workspace.id)
    .order('created_at')
  if (error) throw error
  const canManage =
    can(ctx.role, 'integrations.manage') &&
    !(ctx.workspace.is_demo && isBlockedInDemo('integrations.manage'))
  const blocked = !features.integrations
    ? 'Integrations are disabled on this server: set CONNECTIONS_ENCRYPTION_KEY.'
    : !ctx.limits.has_outbound_integrations
      ? 'Slack and webhook integrations are available on Pro and Business.'
      : null

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Integrations"
        description="Where rules send notifications and processed emails. URLs and secrets are stored encrypted."
        actions={canManage && !blocked ? <NewDestinationDialog slug={slug} /> : undefined}
      />
      {blocked && (
        <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:border-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {blocked}
        </p>
      )}
      {destinations.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Plug />}
            title="No integrations yet"
            description="Connect Slack to get pinged about urgent mail, or a webhook to push leads into your CRM."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-border divide-y">
            {destinations.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <span className="bg-accent-soft text-accent flex size-9 items-center justify-center rounded-lg">
                  {d.kind === 'slack' ? (
                    <Hash className="size-4" />
                  ) : (
                    <Webhook className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[14px] font-medium">
                    {d.name} <Badge>{d.kind === 'slack' ? 'Slack' : 'Signed webhook'}</Badge>{' '}
                    {!d.is_active && <Badge>Paused</Badge>}
                  </p>
                  <p className="text-muted-foreground text-[12.5px]">
                    <span className="money">{d.url_hint}</span> ·{' '}
                    {d.last_success_at
                      ? `last delivery ${formatRelativeTime(d.last_success_at)}`
                      : 'not used yet'}
                  </p>
                  {d.last_error && (
                    <p className="text-[12px] text-red-600 dark:text-red-400">
                      Last error: {d.last_error}
                    </p>
                  )}
                </div>
                {canManage && (
                  <DestinationActions slug={slug} id={d.id} name={d.name} isActive={d.is_active} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
