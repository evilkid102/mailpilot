import { formatRelativeTime } from '@/lib/shared'
import { CircleDashed, Mail } from 'lucide-react'
import type { Metadata } from 'next'
import { PageHeader } from '@/components/app/page-header'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can, isBlockedInDemo } from '@/lib/auth/permissions'
import { formatLimit } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import { MailboxActions, NewMailboxDialog, TestEmailDialog } from './mailbox-controls'

export const metadata: Metadata = { title: 'Mailboxes' }

const PROVIDERS = [
  {
    name: 'Postmark inbound',
    how: 'Servers → Inbound stream → Settings → Webhook URL: paste the inbound URL. Forward your shared address to the Postmark inbound address.',
  },
  {
    name: 'Mailgun routes',
    how: 'Receiving → Create route → Forward → paste the inbound URL (Mailgun posts multipart form data with attachments).',
  },
  {
    name: 'SendGrid Inbound Parse',
    how: 'Settings → Inbound Parse → add host & URL → paste the inbound URL. Tick “POST the raw, full MIME message” off.',
  },
  {
    name: 'Zapier / Make / n8n',
    how: 'POST JSON to the inbound URL: { "from": "Name <a@b.com>", "subject": "…", "text": "…", "message_id": "…" }. See docs/integrations.md.',
  },
]

export default async function MailboxesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ new?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const { data: mailboxes, error } = await supabase
    .from('mailboxes')
    .select('id, name, provider, address, status, last_received_at, last_error, created_at')
    .eq('workspace_id', ctx.workspace.id)
    .order('created_at')
  if (error) throw error
  const canManage =
    can(ctx.role, 'mailboxes.manage') &&
    !(ctx.workspace.is_demo && isBlockedInDemo('mailboxes.manage'))

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Mailboxes"
        description={`${mailboxes.length} of ${formatLimit(ctx.limits.mailboxes)} mailboxes on the ${ctx.workspace.plan} plan.`}
        actions={
          <>
            <TestEmailDialog
              slug={slug}
              mailboxes={mailboxes
                .filter((m) => m.status !== 'paused')
                .map((m) => ({ value: m.id, label: m.name }))}
            />
            {canManage && <NewMailboxDialog slug={slug} openInitially={sp.new === '1'} />}
          </>
        }
      />
      {ctx.workspace.is_demo && (
        <p className="border-border bg-surface-muted text-muted-foreground mb-4 rounded-md border px-3 py-2 text-[13px]">
          Mailbox settings are read-only in the shared demo. You can still send a test email.
        </p>
      )}

      {mailboxes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Mail />}
            title="No mailboxes yet"
            description="Add a forwarding mailbox to start receiving email."
            action={canManage ? <NewMailboxDialog slug={slug} /> : undefined}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-border divide-y">
            {mailboxes.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <span className="bg-accent-soft text-accent flex size-9 items-center justify-center rounded-lg">
                  <Mail className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[14px] font-medium">
                    {m.name}
                    <Badge
                      tone={
                        m.status === 'active'
                          ? 'green'
                          : m.status === 'paused'
                            ? 'neutral'
                            : 'amber'
                      }
                    >
                      {m.status === 'needs_attention'
                        ? 'Needs attention'
                        : m.status === 'active'
                          ? 'Active'
                          : 'Paused'}
                    </Badge>
                  </p>
                  <p className="text-muted-foreground text-[12.5px]">
                    Forwarding{m.address ? ` · ${m.address}` : ''} ·{' '}
                    {m.last_received_at
                      ? `last email ${formatRelativeTime(m.last_received_at)}`
                      : 'no email received yet'}
                  </p>
                  {m.last_error && (
                    <p className="text-[12px] text-red-600 dark:text-red-400">{m.last_error}</p>
                  )}
                </div>
                <MailboxActions
                  slug={slug}
                  mailboxId={m.id}
                  name={m.name}
                  isPaused={m.status === 'paused'}
                  canManage={canManage}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Connecting a forwarding mailbox</CardTitle>
          </CardHeader>
          <ul className="space-y-3 px-5 pb-5 text-[13px]">
            {PROVIDERS.map((p) => (
              <li key={p.name}>
                <p className="font-medium">{p.name}</p>
                <p className="text-muted-foreground">{p.how}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Direct mailbox connections</CardTitle>
          </CardHeader>
          <ul className="space-y-3 px-5 pb-5 text-[13px]">
            {[
              [
                'Gmail / Google Workspace',
                'Not included in v1. Reading Gmail needs restricted Google scopes and an annual third-party security assessment before public launch. Forwarding works today with any Gmail account.',
              ],
              [
                'Microsoft 365 / Outlook',
                'Not included in v1. Needs a Microsoft Entra app with publisher verification. Forwarding works today with any Outlook mailbox.',
              ],
            ].map(([name, note]) => (
              <li key={name} className="flex gap-2">
                <CircleDashed className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <span>
                  <span className="font-medium">{name}</span>
                  <span className="text-muted-foreground block">{note}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
