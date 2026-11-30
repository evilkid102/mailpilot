import 'server-only'
import { createRateLimiter, optionalEnv } from '@/lib/shared'
import { headers } from 'next/headers'

const MINUTE = 60_000
const DEFAULT_AUTH_ATTEMPTS = 10

const authLimit =
  Number(optionalEnv('AUTH_RATE_LIMIT') ?? DEFAULT_AUTH_ATTEMPTS) || DEFAULT_AUTH_ATTEMPTS

export const limiters = {
  auth: createRateLimiter({ limit: authLimit, windowMs: 10 * MINUTE }),
  passwordReset: createRateLimiter({ limit: 5, windowMs: 60 * MINUTE }),
  ai: createRateLimiter({ limit: 30, windowMs: MINUTE }),
  inbound: createRateLimiter({ limit: 120, windowMs: MINUTE }),
  upload: createRateLimiter({ limit: 60, windowMs: MINUTE }),
  write: createRateLimiter({ limit: 120, windowMs: MINUTE }),
}

/** Best-effort client IP from proxy headers. Used only as a rate-limit key, never for auth. */
export async function clientIp(): Promise<string> {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
}

export function ipFromRequest(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  )
}
