import { formatRelativeTime } from '@/lib/shared'
import { Inbox, Paperclip, Search } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import {
  CategoryChip,
  EMAIL_STATUS,
  SentimentIcon,
  StatusBadge,
  UrgencyBadge,
} from '@/components/mail/mail-bits'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import type { EmailStatus } from '@/lib/supabase/types'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Inbox' }

const MAX_ROWS = 200
const TABS: Array<EmailStatus | null> = [null, 'needs_review', 'routed', 'done', 'failed']
const isUuid = (v?: string) => /^[0-9a-f-]{36}$/.test(v ?? '')

export default async function InboxPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ status?: string; department?: string; category?: string; q?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const ws = ctx.workspace.id
  const status = TABS.find((t) => t === sp.status) ?? null
  const department = isUuid(sp.department) ? sp.department! : null
  const category = isUuid(sp.category) ? sp.category! : null
  const q = (sp.q ?? '').trim().slice(0, 100)
  const supabase = await createClient()

  let query = supabase
    .from('emails')
    .select(
      'id, subject, from_name, from_address, summary, status, urgency, sentiment, received_at, confidence, categories(name, color), departments(name), attachments(count)',
    )
    .eq('workspace_id', ws)
    .order('received_at', { ascending: false })
    .limit(MAX_ROWS)
  if (status) query = query.eq('status', status)
  if (department) query = query.eq('department_id', department)
  if (category) query = query.eq('category_id', category)
  if (q) {
    const like = `%${q.replace(/[\\%_,()]/g, (c) => `\\${c}`)}%`
    query = query.or(`subject.ilike.${like},from_address.ilike.${like},from_name.ilike.${like}`)
  }
  const [{ data: emails, error }, { data: departments }, { data: categories }] = await Promise.all([
    query,
    supabase.from('departments').select('id, name').eq('workspace_id', ws).order('name'),
    supabase
      .from('categories')
      .select('id, name')
      .eq('workspace_id', ws)
      .eq('is_archived', false)
      .order('name'),
  ])
  if (error) throw error

  const link = (overrides: Record<string, string | null>) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries({
      status,
      department,
      category,
      q: q || null,
      ...overrides,
    }))
      if (v) next.set(k, v)
    const s = next.toString()
    return `/w/${slug}/inbox${s ? `?${s}` : ''}`
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Inbox"
        description="Every email MailPilot has received, with what the automation decided."
      />
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t ?? 'all'}
            href={link({ status: t })}
            aria-current={t === status ? 'true' : undefined}
            className={cn(
              'inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] font-medium transition-colors',
              t === status
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-surface text-muted-foreground hover:text-foreground',
            )}
          >
            {t ? EMAIL_STATUS[t].label : 'All'}
          </Link>
        ))}
      </nav>
      <Card className="overflow-hidden">
        <form
          action={`/w/${slug}/inbox`}
          className="border-border flex flex-wrap items-center gap-2 border-b p-3"
        >
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative w-full max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search subject or sender"
              aria-label="Search emails"
              className="border-border bg-surface h-8 w-full rounded-md border pr-3 pl-8 text-[13px]"
            />
          </div>
          <select
            name="department"
            defaultValue={department ?? ''}
            aria-label="Department"
            className="border-border bg-surface h-8 rounded-md border px-2 text-[13px]"
          >
            <option value="">All departments</option>
            {(departments ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            name="category"
            defaultValue={category ?? ''}
            aria-label="Category"
            className="border-border bg-surface h-8 rounded-md border px-2 text-[13px]"
          >
            <option value="">All categories</option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Apply
          </button>
          <span className="tabular text-muted-foreground ml-auto text-[12.5px]">
            {emails.length === MAX_ROWS ? `Latest ${MAX_ROWS}` : `${emails.length} emails`}
          </span>
        </form>
        {emails.length === 0 ? (
          <EmptyState
            icon={<Inbox />}
            title={
              status || q || department || category
                ? 'No emails match these filters'
                : 'No emails yet'
            }
            description={
              status || q || department || category
                ? 'Try clearing a filter.'
                : 'Connect a mailbox and send a test email to see the automation work.'
            }
          />
        ) : (
          <ul className="divide-border divide-y">
            {emails.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/w/${slug}/inbox/${e.id}`}
                  className="hover:bg-surface-muted/50 grid gap-1 px-4 py-3 transition-colors md:grid-cols-[200px_minmax(0,1fr)_auto] md:items-center md:gap-4"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">
                      {e.from_name || e.from_address}
                    </span>
                    <span className="text-muted-foreground block truncate text-[12px]">
                      {e.from_address}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13.5px]">
                      <span className="truncate font-medium">{e.subject || '(no subject)'}</span>
                      {(e.attachments?.[0]?.count ?? 0) > 0 && (
                        <Paperclip
                          className="text-muted-foreground size-3.5 shrink-0"
                          aria-label="Has attachments"
                        />
                      )}
                      <SentimentIcon sentiment={e.sentiment} />
                    </span>
                    <span className="text-muted-foreground block truncate text-[12.5px]">
                      {e.summary ?? 'Not processed yet.'}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 md:justify-end">
                    {e.categories && (
                      <CategoryChip name={e.categories.name} color={e.categories.color} />
                    )}
                    {e.departments && (
                      <span className="text-muted-foreground text-[12px]">
                        → {e.departments.name}
                      </span>
                    )}
                    <UrgencyBadge urgency={e.urgency} />
                    <StatusBadge status={e.status} />
                    <span className="text-muted-foreground w-16 text-right text-[12px]">
                      {formatRelativeTime(e.received_at)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
