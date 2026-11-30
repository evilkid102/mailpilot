'use server'

import { fail, ok, toActionError, type ActionResult } from '@/lib/actions/result'
import { requireUser } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import { workspaceSchema } from '@/lib/validation'

export async function createWorkspace(input: unknown): Promise<ActionResult<{ slug: string }>> {
  try {
    await requireUser()
    const values = workspaceSchema.parse(input)
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('create_workspace', {
      p_name: values.name,
      p_slug: values.slug,
    })
    if (error) {
      if (error.code === '23505')
        return fail('conflict', 'That URL is taken.', { slug: 'That URL is already taken' })
      throw error
    }
    return ok({ slug: data.slug })
  } catch (err) {
    return toActionError(err, 'workspace.create')
  }
}

export async function acceptInvitation(token: string): Promise<ActionResult<{ slug: string }>> {
  try {
    await requireUser()
    if (!/^[a-f0-9]{48}$/.test(token))
      return fail('not_found', 'This invitation link is not valid.')
    const supabase = await createClient()
    const { data: workspaceId, error } = await supabase.rpc('accept_invitation', { p_token: token })
    if (error) {
      if (error.code === '42501')
        return fail(
          'forbidden',
          'This invitation was sent to a different email address. Sign in with that email to accept it.',
        )
      throw error
    }
    const { data: ws } = await supabase
      .from('workspaces')
      .select('slug')
      .eq('id', workspaceId)
      .single()
    return ok({ slug: ws?.slug ?? '' })
  } catch (err) {
    return toActionError(err, 'invitation.accept')
  }
}
