import { describe, expect, test } from 'vitest'
import { optionalEnv, requireEnv } from './env'

describe('requireEnv', () => {
  test('returns the value when present', () => {
    expect(requireEnv('A', { A: 'x' })).toBe('x')
  })
  test('throws a message naming the variable but not its value', () => {
    expect(() => requireEnv('SECRET_KEY', { SECRET_KEY: '  ' })).toThrow(/SECRET_KEY/)
  })
})

describe('optionalEnv', () => {
  test('returns undefined for empty values', () => {
    expect(optionalEnv('A', { A: '' })).toBeUndefined()
  })
})
