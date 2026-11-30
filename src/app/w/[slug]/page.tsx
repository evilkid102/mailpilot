import { Stagger, StaggerItem } from '@/components/motion'
import { formatRelativeTime } from '@/lib/shared'
import { AlertTriangle, ArrowRight, Inbox, Send } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { BreakdownBars, DailyVolumeChart } from '@/components/charts/charts'
import { KpiCard } from '@/components/charts/kpi-card'
import { RangeFilter } from '@/components/charts/range-filter'
import { StatusBadge } from '@/components/mail/mail-bits'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { getOverview, successRate } from '@/lib/data/overview'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Overview' }

export default async function OverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ range?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const range = sp.range === '7' ? 7 : sp.range === '90' ? 90 : 30
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const [{ overview: o, daily, breakdown }, { data: attention }, { count: mailboxCount }] =
    await Promise.all([
      getOverview(ctx.workspace.id, range),
      supabase
        .from('emails')
        .select('id, subject, from_name, from_address, status, received_at, urgency')
        .eq('workspace_id', ctx.workspace.id)
        .in('status', ['needs_review', 'failed'])
        .order('received_at', { ascending: false })
        .limit(6),
      supabase
        .from('mailboxes')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', ctx.workspace.id),
    ])
  const rate = successRate(o)

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Overview"
        description={`Email automation over the last ${range} days.`}
        actions={<RangeFilter value={range} />}
      />

      {(mailboxCount ?? 0) === 0 && (
        <Card className="mb-6 p-6">
          <h2 className="font-display text-lg font-semibold">Connect your first mailbox</h2>
          <p className="text-muted-foreground mt-1 max-w-xl text-sm">
            Create a forwarding address, point your shared inbox at it, and MailPilot starts
            classifying and routing every message. You can send a test email right away.
          </p>
          <Link href={`/w/${slug}/mailboxes`} className={buttonVariants({ className: 'mt-4' })}>
            Set up a mailbox <ArrowRight />
          </Link>
        </Card>
      )}

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StaggerItem>
          <KpiCard
            label="Emails processed"
            value={o.emails}
            footer={`${o.auto_categorised.toLocaleString('en-US')} categorised automatically`}
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Awaiting review"
            value={o.needs_review}
            hint="Low-confidence or unrouted emails waiting for a person."
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Run success rate"
            value={rate}
            kind="percent"
            footer={
              o.failed_runs > 0 ? `${o.failed_runs} failed run(s) to check` : 'No failed runs'
            }
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Avg. processing time"
            value={o.avg_processing_ms === null ? null : o.avg_processing_ms / 1000}
            kind="decimal"
            hint="Seconds from a run starting to finishing, for successful runs."
            footer="seconds per email"
          />
        </StaggerItem>
      </Stagger>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Daily volume</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <DailyVolumeChart data={daily} />
            </CardContent>
          </Card>
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>By category</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {breakdown.categories.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No emails yet.</p>
                ) : (
                  <BreakdownBars
                    data={breakdown.categories.map((c) => ({
                      label: c.name,
                      value: c.count,
                      color: c.color,
                    }))}
                  />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>By department</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {breakdown.departments.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Nothing routed yet.</p>
                ) : (
                  <BreakdownBars
                    data={breakdown.departments.map((d) => ({
                      label: d.name,
                      value: d.count,
                      note: `${d.open} open`,
                    }))}
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-600" /> Needs a person
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {(attention ?? []).length === 0 ? (
                <p className="text-muted-foreground py-2 text-sm">
                  Nothing waiting. Every email was handled.
                </p>
              ) : (
                <ul className="space-y-1">
                  {(attention ?? []).map((e) => (
                    <li key={e.id}>
                      <Link
                        href={`/w/${slug}/inbox/${e.id}`}
                        className="hover:bg-surface-muted -mx-2 block rounded-md px-2 py-2 transition-colors"
                      >
                        <span className="block truncate text-[13.5px] font-medium">
                          {e.subject || '(no subject)'}
                        </span>
                        <span className="text-muted-foreground mt-0.5 flex items-center gap-2 text-[12px]">
                          <span className="truncate">{e.from_name || e.from_address}</span>
                          <span className="shrink-0">· {formatRelativeTime(e.received_at)}</span>
                          <StatusBadge status={e.status} className="ml-auto" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href={`/w/${slug}/inbox?status=needs_review`}
                className={buttonVariants({
                  variant: 'secondary',
                  size: 'sm',
                  className: 'mt-3 w-full',
                })}
              >
                <Inbox /> Open review queue
              </Link>
            </CardContent>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="bg-accent-soft text-accent flex size-9 items-center justify-center rounded-lg">
                <Send className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium">
                  {o.pending_drafts} reply draft(s) awaiting approval
                </p>
                <p className="text-muted-foreground text-[12px]">
                  {o.open_tasks} open task(s) created by rules
                </p>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <Link
                href={`/w/${slug}/drafts`}
                className={buttonVariants({
                  variant: 'secondary',
                  size: 'sm',
                  className: 'flex-1',
                })}
              >
                Review drafts
              </Link>
              <Link
                href={`/w/${slug}/tasks`}
                className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'flex-1' })}
              >
                Tasks
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
