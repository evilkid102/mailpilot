import { formatRelativeTime } from '@/lib/shared'
import { Plus, Workflow } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import {
  ACTION_LABELS,
  CONDITION_FIELDS,
  OPERATOR_LABELS,
  parseStoredRule,
} from '@/lib/engine/rules'
import { formatLimit } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import { RuleRowControls } from './rule-row-controls'

export const metadata: Metadata = { title: 'Rules' }

export default async function RulesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const [{ data: rules, error }, { data: categories }, { data: departments }] = await Promise.all([
    supabase
      .from('rules')
      .select('*')
      .eq('workspace_id', ctx.workspace.id)
      .order('priority')
      .order('created_at'),
    supabase.from('categories').select('key, name').eq('workspace_id', ctx.workspace.id),
    supabase.from('departments').select('id, name').eq('workspace_id', ctx.workspace.id),
  ])
  if (error) throw error
  const canManage = can(ctx.role, 'automation.manage')
  const label = (field: string, value: string) =>
    field === 'category' ? (categories?.find((c) => c.key === value)?.name ?? value) : value
  const dept = (id: string) => departments?.find((d) => d.id === id)?.name ?? 'a department'

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Rules"
        description={`When an email arrives → if conditions match → run actions. ${rules.length} of ${formatLimit(ctx.limits.rules)} rules on the ${ctx.workspace.plan} plan.`}
        actions={
          canManage ? (
            <Link href={`/w/${slug}/rules/new`} className={buttonVariants()}>
              <Plus /> New rule
            </Link>
          ) : undefined
        }
      />
      {rules.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Workflow />}
            title="No rules yet"
            description="Emails are still classified, but nothing is routed until you add a rule."
            action={
              canManage ? (
                <Link href={`/w/${slug}/rules/new`} className={buttonVariants()}>
                  Create your first rule
                </Link>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ol className="space-y-3">
          {rules.map((r) => {
            const parsed = parseStoredRule(r)
            return (
              <li key={r.id}>
                <Card
                  className={r.is_enabled ? 'hover:shadow-pop transition-shadow' : 'opacity-60'}
                >
                  <div className="flex flex-wrap items-start gap-4 p-5">
                    <span className="money text-muted-foreground w-10 pt-0.5 text-[12px]">
                      #{r.priority}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Link
                        href={`/w/${slug}/rules/${r.id}`}
                        className="text-[15px] font-semibold hover:underline"
                      >
                        {r.name}
                      </Link>
                      <p className="text-muted-foreground text-[13px]">
                        <span className="text-foreground font-medium">If </span>
                        {parsed.conditions.length === 0
                          ? 'any email'
                          : parsed.conditions
                              .map(
                                (c) =>
                                  `${CONDITION_FIELDS[c.field].label.toLowerCase()} ${OPERATOR_LABELS[c.operator]} “${label(c.field, c.value)}”`,
                              )
                              .join(parsed.match === 'any' ? ' or ' : ' and ')}
                      </p>
                      <p className="text-muted-foreground text-[13px]">
                        <span className="text-foreground font-medium">Then </span>
                        {parsed.actions
                          .map((a) =>
                            a.type === 'route'
                              ? `route to ${dept(a.department)}`
                              : ACTION_LABELS[a.type].toLowerCase(),
                          )
                          .join(', ')}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {r.stop_processing && <Badge>Stops later rules</Badge>}
                        {r.allow_auto_send && <Badge tone="amber">Sends without approval</Badge>}
                        <Badge>
                          {r.run_count.toLocaleString('en-US')} match{r.run_count === 1 ? '' : 'es'}
                          {r.last_matched_at
                            ? ` · last ${formatRelativeTime(r.last_matched_at)}`
                            : ''}
                        </Badge>
                      </div>
                    </div>
                    <RuleRowControls
                      slug={slug}
                      ruleId={r.id}
                      name={r.name}
                      isEnabled={r.is_enabled}
                      canManage={canManage}
                    />
                  </div>
                </Card>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
