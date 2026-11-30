import { describe, expect, test } from 'vitest'
import { checkLimit, isPlanTier, tierAtLeast } from './plan-limits'

describe('checkLimit', () => {
  test('allows usage below the limit', () => {
    expect(checkLimit(4, 5)).toMatchObject({ allowed: true, remaining: 1, ratio: 0.8 })
  })
  test('blocks usage that would exceed the limit', () => {
    expect(checkLimit(5, 5).allowed).toBe(false)
    expect(checkLimit(3, 5, 3).allowed).toBe(false)
  })
  test('treats null as unlimited', () => {
    expect(checkLimit(10_000, null)).toMatchObject({ allowed: true, remaining: null, ratio: null })
  })
})

describe('tierAtLeast', () => {
  test('orders tiers free < pro < business', () => {
    expect(tierAtLeast('business', 'pro')).toBe(true)
    expect(tierAtLeast('pro', 'pro')).toBe(true)
    expect(tierAtLeast('free', 'pro')).toBe(false)
  })
})

describe('isPlanTier', () => {
  test('rejects unknown strings', () => {
    expect(isPlanTier('enterprise')).toBe(false)
    expect(isPlanTier('pro')).toBe(true)
  })
})
