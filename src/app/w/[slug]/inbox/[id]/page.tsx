import { formatRelativeTime } from '@/lib/shared'
import { AlertCircle, CheckCircle2, FileText, MinusCircle, Paperclip } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import {
  CategoryChip,
  ConfidenceMeter,
  RunStatusBadge,
  SentimentIcon,
  StatusBadge,
  UrgencyBadge,
} from '@/components/mail/mail-bits'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { LocalTime } from '@/components/ui/local-time'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { features } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { DraftsPanel, RetryRunButton, TriagePanel } from './email-controls'

export const metadata: Metadata = { title: 'Email' }

const FACT_LABELS: Record<string, string> = {
  company: 'Company',
  amount: 'Amount',
  reference: 'Reference',
  due_date: 'Due date',
  phone: 'Phone',
  next_action: 'Next action',
}

function formatBytes(n: number) {
  return n >= 1_048_576
    ? `${(n / 1_048_576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`
}

export default async function EmailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>
}) {
  const { slug, id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const ctx = await getWorkspaceContext(slug)
  const ws = ctx.workspace.id
  const supabase = await createClient()
  const { data: email } = await supabase
    .from('emails')
    .select('*, categories(name, color), departments(name), mailboxes(name)')
    .eq('id', id)
    .eq('workspace_id', ws)
    .maybeSingle()
  if (!email) notFound()

  const [attachments, drafts, runs, categories, departments, members] = await Promise.all([
    supabase.from('attachments').select('*').eq('email_id', id).order('created_at'),
    supabase
      .from('reply_drafts')
      .select('*')
      .eq('email_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('executions')
      .select('*, execution_steps(*)')
      .eq('email_id', id)
      .order('created_at', { ascending: false })
      .order('id', { referencedTable: 'execution_steps' }),
    supabase
      .from('categories')
      .select('id, name')
      .eq('workspace_id', ws)
      .eq('is_archived', false)
      .order('name'),
    supabase.from('departments').select('id, name').eq('workspace_id', ws).order('name'),
    supabase
      .from('memberships')
      .select('user_id, profiles(full_name, email)')
      .eq('workspace_id', ws),
  ])
  const files = attachments.data ?? []
  const paths = files.flatMap((a) => (a.storage_path ? [a.storage_path] : []))
  const signed = paths.length
    ? ((await supabase.storage.from('email-attachments').createSignedUrls(paths, 600)).data ?? [])
    : []
  const urlFor = (p: string | null) => signed.find((s) => s.path === p)?.signedUrl
  const facts = Object.entries((email.extracted ?? {}) as Record<string, string | null>).filter(
    ([, v]) => v,
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8 md:py-8">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={email.status} />
          <UrgencyBadge urgency={email.urgency} />
          {email.categories && (
            <CategoryChip name={email.categories.name} color={email.categories.color} />
          )}
          {email.classification_source === 'manual' && <Badge>Category set by a person</Badge>}
          {email.tags.map((t) => (
            <Badge key={t}>#{t}</Badge>
          ))}
        </div>
        <h1 className="font-display mt-3 text-2xl font-semibold tracking-tight">
          {email.subject || '(no subject)'}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          From{' '}
          <span className="text-foreground font-medium">
            {email.from_name || email.from_address}
          </span>{' '}
          &lt;{email.from_address}&gt; · {email.mailboxes?.name} ·{' '}
          <LocalTime iso={email.received_at} />
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                What the automation understood <SentimentIcon sentiment={email.sentiment} />{' '}
                <span className="ml-auto">
                  <ConfidenceMeter
                    value={email.confidence === null ? null : Number(email.confidence)}
                  />
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <p className="text-[14px]">
                {email.summary ?? 'This email has not been processed yet.'}
              </p>
              {facts.length > 0 && (
                <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {facts.map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-muted-foreground text-[12px]">{FACT_LABELS[k] ?? k}</dt>
                      <dd className="money text-[13.5px]">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="text-muted-foreground text-[12px]">
                {email.classification_source === 'ai'
                  ? 'Classified by AI.'
                  : email.classification_source === 'rules'
                    ? 'Classified by keyword rules (AI not configured or allowance used).'
                    : email.classification_source === 'manual'
                      ? 'Category chosen by a person.'
                      : ''}{' '}
                Facts are only shown when present in the email; verify amounts before paying.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Message</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <pre className="font-sans text-[14px] leading-relaxed break-words whitespace-pre-wrap">
                {email.body_text || '(empty message)'}
              </pre>
              {files.length > 0 && (
                <ul className="border-border mt-5 space-y-2 border-t pt-4">
                  {files.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-2 text-[13px]">
                      <Paperclip className="text-muted-foreground size-4" />
                      {urlFor(a.storage_path) ? (
                        <a
                          href={urlFor(a.storage_path) ?? undefined}
                          target="_blank"
                          rel="noreferrer"
                          className="text-accent font-medium hover:underline"
                        >
                          {a.file_name}
                        </a>
                      ) : (
                        <span className="font-medium">{a.file_name}</span>
                      )}
                      <span className="text-muted-foreground">{formatBytes(a.size_bytes)}</span>
                      {a.extracted_text ? (
                        <Badge tone="green">
                          <FileText /> Text read
                        </Badge>
                      ) : a.extraction_error ? (
                        <Badge tone="red">{a.extraction_error}</Badge>
                      ) : (
                        <Badge>{(a.extracted as { note?: string })?.note ?? 'Not read'}</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Reply</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <DraftsPanel
                slug={slug}
                emailId={email.id}
                drafts={drafts.data ?? []}
                aiMode={features.ai ? 'live' : 'demo'}
              />
              <p className="text-muted-foreground mt-3 text-[12px]">
                Replies are never sent without a person approving them, unless a Business-plan rule
                explicitly allows automatic replies.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Triage</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <TriagePanel
                slug={slug}
                emailId={email.id}
                categoryId={email.category_id}
                departmentId={email.department_id}
                assignedTo={email.assigned_to}
                categories={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                departments={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
                members={(members.data ?? []).map((m) => ({
                  value: m.user_id,
                  label: m.profiles?.full_name || m.profiles?.email || 'Member',
                }))}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Automation log</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 pt-0">
              {(runs.data ?? []).length === 0 && (
                <p className="text-muted-foreground text-sm">No runs yet.</p>
              )}
              {(runs.data ?? []).map((r) => (
                <div key={r.id}>
                  <div className="flex items-center gap-2 text-[12.5px]">
                    <RunStatusBadge status={r.status} />
                    <span className="text-muted-foreground">
                      {r.trigger === 'manual.rerun' ? 'Re-run' : 'On arrival'} ·{' '}
                      {formatRelativeTime(r.created_at)}
                    </span>
                    {r.status === 'dead' && (
                      <span className="ml-auto">
                        <RetryRunButton slug={slug} runId={r.id} />
                      </span>
                    )}
                  </div>
                  {r.error && (
                    <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">{r.error}</p>
                  )}
                  <ol className="mt-2 space-y-1.5">
                    {r.execution_steps.map((s) => {
                      const Icon =
                        s.status === 'ok'
                          ? CheckCircle2
                          : s.status === 'error'
                            ? AlertCircle
                            : MinusCircle
                      return (
                        <li key={s.id} className="flex gap-2 text-[12.5px]">
                          <Icon
                            className={cn(
                              'mt-0.5 size-3.5 shrink-0',
                              s.status === 'ok'
                                ? 'text-emerald-600'
                                : s.status === 'error'
                                  ? 'text-red-600'
                                  : 'text-muted-foreground',
                            )}
                            aria-label={s.status}
                          />
                          <span className="min-w-0">
                            <span className="font-medium">{s.name}</span>
                            {s.attempt > 1 && (
                              <span className="text-muted-foreground"> · attempt {s.attempt}</span>
                            )}
                            <span className="text-muted-foreground block">{s.message}</span>
                          </span>
                          <span className="money text-muted-foreground ml-auto shrink-0 text-[11px]">
                            {s.duration_ms} ms
                          </span>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
