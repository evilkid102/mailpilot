'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import { categorySchema, departmentSchema } from '@/lib/validation'

const uuid = z.string().uuid()

export async function saveDepartment(slug: string, id: string | null, input: unknown) {
  return runWorkspaceAction(slug, 'departments.save', async (ctx) => {
    assertCan(ctx, 'automation.manage')
    const v = departmentSchema.parse(input)
    const row = { name: v.name, description: v.description, notify_email: v.notifyEmail || null }
    const supabase = await createClient()
    const { error } = id
      ? await supabase
          .from('departments')
          .update(row)
          .eq('id', uuid.parse(id))
          .eq('workspace_id', ctx.workspace.id)
      : await supabase.from('departments').insert({ ...row, workspace_id: ctx.workspace.id })
    if (error) throw error
    revalidatePath(`/w/${slug}/departments`)
    return ok()
  })
}

export async function deleteDepartment(slug: string, id: string) {
  return runWorkspaceAction(slug, 'departments.delete', async (ctx) => {
    assertCan(ctx, 'automation.manage')
    const supabase = await createClient()
    const { count } = await supabase
      .from('rules')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', ctx.workspace.id)
      .contains('actions', [{ department: id }])
    if (count)
      return fail(
        'conflict',
        `This department is used by ${count} rule(s). Change those rules first.`,
      )
    const { error } = await supabase
      .from('departments')
      .delete()
      .eq('id', uuid.parse(id))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/departments`)
    return ok()
  })
}

export async function saveCategory(slug: string, id: string | null, input: unknown) {
  return runWorkspaceAction(slug, 'categories.save', async (ctx) => {
    assertCan(ctx, 'automation.manage')
    const v = categorySchema.parse(input)
    const keywords = v.keywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 40)
    const row = { name: v.name, description: v.description, keywords, color: v.color.toUpperCase() }
    const supabase = await createClient()
    const { error } = id
      ? await supabase
          .from('categories')
          .update(row)
          .eq('id', uuid.parse(id))
          .eq('workspace_id', ctx.workspace.id)
      : await supabase
          .from('categories')
          .insert({ ...row, key: v.key, workspace_id: ctx.workspace.id })
    if (error) throw error
    revalidatePath(`/w/${slug}/departments`)
    return ok()
  })
}

export async function setCategoryArchived(slug: string, id: string, isArchived: boolean) {
  return runWorkspaceAction(slug, 'categories.archive', async (ctx) => {
    assertCan(ctx, 'automation.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('categories')
      .update({ is_archived: isArchived })
      .eq('id', uuid.parse(id))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/departments`)
    return ok()
  })
}
