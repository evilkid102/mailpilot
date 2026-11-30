import { ListChecks } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { Card } from '@/components/ui/card'
import { LocalTime } from '@/components/ui/local-time'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { TaskToggle } from './task-toggle'

export const metadata: Metadata = { title: 'Tasks' }

function isOverdue(due: string | null): boolean {
  return due !== null && Date.parse(due) < Date.now()
}

export default async function TasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ show?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const showDone = sp.show === 'done'
  const supabase = await createClient()
  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('id, title, due_at, status, emails(id, subject), departments(name)')
    .eq('workspace_id', ctx.workspace.id)
    .eq('status', showDone ? 'done' : 'open')
    .order('due_at', { ascending: !showDone, nullsFirst: false })
    .limit(200)
  if (error) throw error

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Tasks"
        description="Follow-ups created by rules (e.g. “Enter bill”). Tick them off as you go."
        actions={
          <Link
            href={`/w/${slug}/tasks${showDone ? '' : '?show=done'}`}
            className="text-accent text-[13px] hover:underline"
          >
            {showDone ? 'Show open tasks' : 'Show completed'}
          </Link>
        }
      />
      {tasks.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ListChecks />}
            title={showDone ? 'Nothing completed yet' : 'No open tasks'}
            description="Add a “Create task” action to a rule to turn emails into follow-ups."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-border divide-y">
            {tasks.map((t) => {
              const overdue = t.status === 'open' && isOverdue(t.due_at)
              return (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                  <TaskToggle
                    slug={slug}
                    taskId={t.id}
                    isDone={t.status === 'done'}
                    title={t.title}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-[14px]',
                        t.status === 'done' && 'text-muted-foreground line-through',
                      )}
                    >
                      {t.title}
                    </p>
                    <p className="text-muted-foreground text-[12px]">
                      {t.departments?.name ?? 'No department'}
                      {t.emails && (
                        <>
                          {' · '}
                          <Link
                            href={`/w/${slug}/inbox/${t.emails.id}`}
                            className="hover:underline"
                          >
                            {t.emails.subject || 'email'}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                  {t.due_at && (
                    <span
                      className={cn(
                        'text-[12px] whitespace-nowrap',
                        overdue
                          ? 'font-medium text-red-600 dark:text-red-400'
                          : 'text-muted-foreground',
                      )}
                    >
                      {overdue ? 'Overdue · ' : 'Due '}
                      <LocalTime iso={t.due_at} format="day" />
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
