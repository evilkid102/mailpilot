import 'server-only'
import { getWorkspaceContext, type WorkspaceContext } from '@/lib/auth/dal'
import { limiters } from '@/lib/rate-limit'
import { fail, toActionError, type ActionResult } from './result'

export async function runWorkspaceAction<T>(
  slug: string,
  name: string,
  fn: (ctx: WorkspaceContext) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    const ctx = await getWorkspaceContext(slug)
    if (!limiters.write.check(`write:${ctx.user.id}`).allowed) {
      return fail('rate_limited', 'You’re doing that too quickly. Please slow down.')
    }
    return await fn(ctx)
  } catch (err) {
    if (isNextControlFlow(err)) throw err
    return toActionError(err, name)
  }
}

function isNextControlFlow(err: unknown): boolean {
  const digest = (err as { digest?: unknown } | null)?.digest
  return (
    typeof digest === 'string' &&
    (digest.startsWith('NEXT_') || digest.startsWith('NEXT_HTTP_ERROR_FALLBACK'))
  )
}
