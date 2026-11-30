import { formatRelativeTime } from '@/lib/shared'
import { MessageSquareReply } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Reply drafts' }

export default async function DraftsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const { data: drafts, error } = await supabase
    .from('reply_drafts')
    .select(
      'id, body, status, source, created_at, emails(id, subject, from_name, from_address), rules(name)',
    )
    .eq('workspace_id', ctx.workspace.id)
    .in('status', ['pending_approval', 'approved', 'failed'])
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw error

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Reply drafts"
        description="Replies drafted by rules or teammates. Nothing is sent until a person approves it."
      />
      {drafts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<MessageSquareReply />}
            title="No drafts waiting"
            description="Add a “Draft a reply for approval” action to a rule, or draft one from any email."
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {drafts.map((d) => (
            <li key={d.id}>
              <Link href={`/w/${slug}/inbox/${d.emails?.id}`} className="block">
                <Card className="hover:shadow-pop p-5 transition-shadow">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        d.status === 'approved' ? 'green' : d.status === 'failed' ? 'red' : 'amber'
                      }
                    >
                      {d.status === 'approved'
                        ? 'Approved, ready to send'
                        : d.status === 'failed'
                          ? 'Send failed'
                          : 'Awaiting approval'}
                    </Badge>
                    <span className="text-muted-foreground text-[12px]">
                      {d.rules
                        ? `by rule “${d.rules.name}”`
                        : d.source === 'ai'
                          ? 'AI draft'
                          : 'Manual'}{' '}
                      · {formatRelativeTime(d.created_at)}
                    </span>
                  </div>
                  <p className="mt-2 text-[14px] font-medium">
                    Re: {d.emails?.subject || '(no subject)'}
                  </p>
                  <p className="text-muted-foreground text-[12.5px]">
                    To {d.emails?.from_name || d.emails?.from_address}
                  </p>
                  <p className="text-muted-foreground mt-2 line-clamp-2 text-[13px] whitespace-pre-line">
                    {d.body}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
