export type PlanTier = 'free' | 'pro' | 'business'

export const PLAN_TIERS: readonly PlanTier[] = ['free', 'pro', 'business'] as const

export type Limit = number | null

export interface LimitCheck {
  allowed: boolean
  used: number
  limit: Limit
  remaining: number | null
  ratio: number | null
}

export function checkLimit(used: number, limit: Limit, increment = 1): LimitCheck {
  if (limit === null) return { allowed: true, used, limit, remaining: null, ratio: null }
  const remaining = Math.max(0, limit - used)
  return {
    allowed: used + increment <= limit,
    used,
    limit,
    remaining,
    ratio: limit === 0 ? 1 : Math.min(1, used / limit),
  }
}

export function tierAtLeast(tier: PlanTier, required: PlanTier): boolean {
  return PLAN_TIERS.indexOf(tier) >= PLAN_TIERS.indexOf(required)
}

export function isPlanTier(value: unknown): value is PlanTier {
  return typeof value === 'string' && (PLAN_TIERS as readonly string[]).includes(value)
}
