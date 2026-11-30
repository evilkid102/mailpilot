import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/app/page-header'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { getBuilderData } from '@/lib/data/rules'
import { parseStoredRule } from '@/lib/engine/rules'
import { createClient } from '@/lib/supabase/server'
import { RuleBuilder, type RuleDraft } from '../rule-builder'

export const metadata: Metadata = { title: 'Edit rule' }

export default async function EditRulePage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>
}) {
  const { slug, id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const ctx = await getWorkspaceContext(slug)
  if (!can(ctx.role, 'automation.manage')) notFound()
  const supabase = await createClient()
  const { data: rule } = await supabase
    .from('rules')
    .select('*')
    .eq('id', id)
    .eq('workspace_id', ctx.workspace.id)
    .maybeSingle()
  if (!rule) notFound()
  const parsed = parseStoredRule(rule)
  const data = await getBuilderData(ctx)
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title={rule.name}
        description={`Matched ${rule.run_count.toLocaleString('en-US')} time(s).`}
      />
      <RuleBuilder
        slug={slug}
        data={data}
        initial={{
          id: rule.id,
          name: rule.name,
          isEnabled: rule.is_enabled,
          priority: rule.priority,
          match: parsed.match,
          conditions: parsed.conditions,
          actions: parsed.actions as RuleDraft['actions'],
          stopProcessing: rule.stop_processing,
          allowAutoSend: rule.allow_auto_send,
        }}
      />
    </div>
  )
}
