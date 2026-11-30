import { describe, expect, test } from 'vitest'
import { createRateLimiter } from './rate-limit'

describe('createRateLimiter', () => {
  test('allows requests up to the limit then blocks', () => {
    // Arrange
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: () => 0 })
    // Act
    const results = [limiter.check('ip'), limiter.check('ip'), limiter.check('ip')]
    // Assert
    expect(results.map((r) => r.allowed)).toEqual([true, true, false])
    expect(results[2]!.remaining).toBe(0)
  })

  test('resets after the window elapses', () => {
    let t = 0
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => t })
    limiter.check('ip')
    expect(limiter.check('ip').allowed).toBe(false)
    t = 1000
    expect(limiter.check('ip').allowed).toBe(true)
  })

  test('tracks keys independently', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0 })
    limiter.check('a')
    expect(limiter.check('b').allowed).toBe(true)
  })

  test('rejects invalid configuration', () => {
    expect(() => createRateLimiter({ limit: 0, windowMs: 1000 })).toThrow()
  })
})
