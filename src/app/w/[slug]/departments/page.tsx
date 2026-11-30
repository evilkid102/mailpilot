import type { Metadata } from 'next'
import { PageHeader } from '@/components/app/page-header'
import { CategoryChip } from '@/components/mail/mail-bits'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { createClient } from '@/lib/supabase/server'
import {
  ArchiveCategory,
  CategoryDialog,
  DeleteDepartment,
  DepartmentDialog,
} from './config-controls'

export const metadata: Metadata = { title: 'Departments & categories' }

export default async function DepartmentsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const [{ data: departments }, { data: categories }] = await Promise.all([
    supabase.from('departments').select('*').eq('workspace_id', ctx.workspace.id).order('name'),
    supabase
      .from('categories')
      .select('*')
      .eq('workspace_id', ctx.workspace.id)
      .order('is_archived')
      .order('name'),
  ])
  const canManage = can(ctx.role, 'automation.manage')

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Departments & categories"
        description="Categories describe what an email is. Departments are where rules send it."
      />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Departments {canManage && <DepartmentDialog slug={slug} />}
          </CardTitle>
        </CardHeader>
        <ul className="divide-border divide-y">
          {(departments ?? []).map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium">{d.name}</p>
                <p className="text-muted-foreground text-[12.5px]">
                  {d.description || 'No description'}
                  {d.notify_email ? ` · notifies ${d.notify_email}` : ''}
                </p>
              </div>
              {canManage && (
                <>
                  <DepartmentDialog
                    slug={slug}
                    dept={{
                      id: d.id,
                      name: d.name,
                      description: d.description,
                      notifyEmail: d.notify_email ?? '',
                    }}
                  />
                  <DeleteDepartment slug={slug} id={d.id} name={d.name} />
                </>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Categories {canManage && <CategoryDialog slug={slug} />}
          </CardTitle>
        </CardHeader>
        <ul className="divide-border divide-y">
          {(categories ?? []).map((c) => (
            <li
              key={c.id}
              className={
                c.is_archived
                  ? 'flex items-center gap-3 px-5 py-3 opacity-60'
                  : 'flex items-center gap-3 px-5 py-3'
              }
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex items-center gap-2">
                  <CategoryChip name={c.name} color={c.color} />
                  <span className="money text-muted-foreground text-[12px]">{c.key}</span>
                  {c.is_archived && (
                    <span className="text-muted-foreground text-[12px]">archived</span>
                  )}
                </p>
                <p className="text-muted-foreground text-[12.5px]">{c.description}</p>
                {c.keywords.length > 0 && (
                  <p className="text-muted-foreground text-[12px]">
                    Keywords: {c.keywords.join(', ')}
                  </p>
                )}
              </div>
              {canManage && (
                <>
                  <CategoryDialog
                    slug={slug}
                    cat={{
                      id: c.id,
                      key: c.key,
                      name: c.name,
                      description: c.description,
                      keywords: c.keywords.join(', '),
                      color: c.color,
                    }}
                  />
                  <ArchiveCategory slug={slug} id={c.id} isArchived={c.is_archived} />
                </>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
