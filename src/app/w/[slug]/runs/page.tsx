import { formatRelativeTime } from '@/lib/shared'
import { Activity } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { RUN_STATUS, RunStatusBadge } from '@/components/mail/mail-bits'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import type { ExecutionStatus } from '@/lib/supabase/types'
import { cn } from '@/lib/utils'
import { RetryRunButton } from '../inbox/[id]/email-controls'

export const metadata: Metadata = { title: 'Runs' }

const FILTERS: Array<ExecutionStatus | null> = [null, 'dead', 'failed', 'running', 'succeeded']

export default async function RunsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ status?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const status = FILTERS.find((f) => f === sp.status) ?? null
  const supabase = await createClient()
  let query = supabase
    .from('executions')
    .select(
      'id, status, trigger, attempts, max_attempts, duration_ms, error, created_at, next_attempt_at, emails(id, subject, from_address), execution_steps(count)',
    )
    .eq('workspace_id', ctx.workspace.id)
    .order('created_at', { ascending: false })
    .limit(150)
  if (status) query = query.eq('status', status)
  const { data: runs, error } = await query
  if (error) throw error

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Runs"
        description="Every automation run, its attempts and outcome. Failed runs can be retried; steps that already succeeded are skipped."
      />
      <nav aria-label="Filter runs" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f ?? 'all'}
            href={`/w/${slug}/runs${f ? `?status=${f}` : ''}`}
            aria-current={f === status ? 'true' : undefined}
            className={cn(
              'inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] font-medium',
              f === status
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-surface text-muted-foreground hover:text-foreground',
            )}
          >
            {f ? RUN_STATUS[f].label : 'All'}
          </Link>
        ))}
      </nav>
      <Card className="overflow-hidden">
        {runs.length === 0 ? (
          <EmptyState
            icon={<Activity />}
            title="No runs here"
            description="Runs appear as emails arrive."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-surface-muted/50 text-muted-foreground text-[12px]">
                <tr>
                  {['Email', 'Status', 'Attempts', 'Steps', 'Duration', 'When', ''].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2 text-left font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="max-w-80 px-4 py-2.5">
                      {r.emails ? (
                        <Link
                          href={`/w/${slug}/inbox/${r.emails.id}`}
                          className="block truncate font-medium hover:underline"
                        >
                          {r.emails.subject || '(no subject)'}
                        </Link>
                      ) : (
                        'Deleted email'
                      )}
                      <span className="text-muted-foreground block truncate text-[12px]">
                        {r.emails?.from_address}
                        {r.trigger === 'manual.rerun' ? ' · re-run' : ''}
                      </span>
                      {r.error && (
                        <span
                          className="block truncate text-[12px] text-red-600 dark:text-red-400"
                          title={r.error}
                        >
                          {r.error}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <RunStatusBadge status={r.status} />
                    </td>
                    <td className="tabular px-4 py-2.5">
                      {r.attempts}/{r.max_attempts}
                    </td>
                    <td className="tabular px-4 py-2.5">{r.execution_steps?.[0]?.count ?? 0}</td>
                    <td className="tabular text-muted-foreground px-4 py-2.5">
                      {r.duration_ms !== null ? `${(r.duration_ms / 1000).toFixed(1)} s` : '–'}
                    </td>
                    <td className="text-muted-foreground px-4 py-2.5 whitespace-nowrap">
                      {r.status === 'failed'
                        ? `retry ${formatRelativeTime(r.next_attempt_at)}`
                        : formatRelativeTime(r.created_at)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {r.status === 'dead' && <RetryRunButton slug={slug} runId={r.id} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
