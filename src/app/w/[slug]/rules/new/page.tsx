import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/app/page-header'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { getBuilderData } from '@/lib/data/rules'
import { RuleBuilder } from '../rule-builder'

export const metadata: Metadata = { title: 'New rule' }

export default async function NewRulePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  if (!can(ctx.role, 'automation.manage')) notFound()
  const data = await getBuilderData(ctx)
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="New rule"
        description="Trigger → conditions → actions. Test it against a real email before saving."
      />
      <RuleBuilder
        slug={slug}
        data={data}
        initial={{
          id: null,
          name: '',
          isEnabled: true,
          priority: 100,
          match: 'all',
          conditions: [
            { field: 'category', operator: 'is', value: data.categories[0]?.value ?? '' },
          ],
          actions: [{ type: 'route', department: data.departments[0]?.value ?? '' }],
          stopProcessing: false,
          allowAutoSend: false,
        }}
      />
    </div>
  )
}
