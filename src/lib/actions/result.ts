import 'server-only'
import type { PostgrestError } from '@supabase/supabase-js'
import { ZodError } from 'zod'
import { PermissionError } from '@/lib/auth/dal'

export type ActionErrorCode =
  | 'validation'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'upgrade_required'
  | 'rate_limited'
  | 'not_configured'
  | 'unknown'

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: ActionErrorCode; fieldErrors?: Record<string, string> }

export function ok<T>(data: T): ActionResult<T>
export function ok(): ActionResult<undefined>
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data }
}

export function fail(code: ActionErrorCode, error: string, fieldErrors?: Record<string, string>) {
  return { ok: false as const, code, error, ...(fieldErrors ? { fieldErrors } : {}) }
}

/**
 * Converts any thrown/returned error into a safe, user-facing ActionResult.
 * Internal details (SQL, stack traces) are logged server-side and never returned to the client.
 */
export function toActionError(err: unknown, context: string): ActionResult<never> {
  if (err instanceof PermissionError) return fail('forbidden', err.message)
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of err.issues) {
      const key = issue.path.join('.') || 'form'
      fieldErrors[key] ??= issue.message
    }
    return fail('validation', 'Please fix the highlighted fields.', fieldErrors)
  }
  if (isPostgrestError(err)) return fromPostgrest(err, context)

  console.error(`[action:${context}]`, err instanceof Error ? err.message : 'unknown error')
  return fail('unknown', 'Something went wrong. Please try again.')
}

function fromPostgrest(err: PostgrestError, context: string): ActionResult<never> {
  if (err.hint === 'upgrade_required')
    return fail('upgrade_required', capitalise(err.message) + '.')
  switch (err.code) {
    case '42501':
      return fail('forbidden', 'You do not have permission to do that.')
    case '23505':
      return fail('conflict', 'That already exists.')
    case 'PGRST116':
    case 'P0002':
      return fail('not_found', 'We could not find that item.')
    case 'P0001':
      return fail('conflict', capitalise(err.message) + '.')
  }
  console.error(`[action:${context}] db error ${err.code}`)
  return fail('unknown', 'Something went wrong. Please try again.')
}

function isPostgrestError(err: unknown): err is PostgrestError {
  return (
    typeof err === 'object' && err !== null && 'code' in err && 'message' in err && 'details' in err
  )
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
