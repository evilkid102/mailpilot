export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAt: number
}

export interface RateLimiter {
  check(key: string): RateLimitResult
}

interface Window {
  count: number
  resetAt: number
}

const MAX_TRACKED_KEYS = 10_000

export function createRateLimiter(options: {
  limit: number
  windowMs: number
  now?: () => number
}): RateLimiter {
  const { limit, windowMs, now = Date.now } = options
  if (limit < 1 || windowMs < 1)
    throw new Error('createRateLimiter: limit and windowMs must be >= 1')
  const windows = new Map<string, Window>()

  return {
    check(key) {
      const t = now()
      const current = windows.get(key)
      if (!current || current.resetAt <= t) {
        if (windows.size >= MAX_TRACKED_KEYS) pruneExpired(windows, t)
        const fresh = { count: 1, resetAt: t + windowMs }
        windows.set(key, fresh)
        return { allowed: true, remaining: limit - 1, resetAt: fresh.resetAt }
      }
      if (current.count >= limit) {
        return { allowed: false, remaining: 0, resetAt: current.resetAt }
      }
      const next = { count: current.count + 1, resetAt: current.resetAt }
      windows.set(key, next)
      return { allowed: true, remaining: limit - next.count, resetAt: next.resetAt }
    },
  }
}

function pruneExpired(windows: Map<string, Window>, t: number): void {
  for (const [key, w] of windows) if (w.resetAt <= t) windows.delete(key)
}
