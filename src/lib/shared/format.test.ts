import { describe, expect, test } from 'vitest'
import { formatCurrency, formatDuration, formatRelativeTime, initials } from './format'

describe('formatCurrency', () => {
  test('formats minor units as dollars', () => {
    expect(formatCurrency(123_456)).toBe('$1,234.56')
  })
  test('respects currency code', () => {
    expect(formatCurrency(1000, 'EUR', 'en-US')).toBe('€10.00')
  })
})

describe('formatDuration', () => {
  test.each([
    [0, '0s'],
    [59, '59s'],
    [60, '1m'],
    [95, '1m 35s'],
    [3600, '1h'],
    [7_300, '2h 1m'],
    [90_000, '1d 1h'],
  ])('formats %i seconds as %s', (input, expected) => {
    expect(formatDuration(input)).toBe(expected)
  })
  test('returns a dash for invalid input', () => {
    expect(formatDuration(-1)).toBe('—')
    expect(formatDuration(Number.NaN)).toBe('—')
  })
})

describe('formatRelativeTime', () => {
  const now = new Date('2026-01-10T12:00:00Z')
  test('says "just now" within 45 seconds', () => {
    expect(formatRelativeTime(new Date('2026-01-10T11:59:30Z'), now)).toBe('just now')
  })
  test('formats past minutes', () => {
    expect(formatRelativeTime('2026-01-10T11:55:00Z', now)).toBe('5 minutes ago')
  })
  test('formats future days', () => {
    expect(formatRelativeTime('2026-01-12T12:00:00Z', now)).toBe('in 2 days')
  })
})

describe('initials', () => {
  test('uses first letters of first two words', () => {
    expect(initials('Ada Lovelace King')).toBe('AL')
  })
  test('uses local part of an email', () => {
    expect(initials('grace.hopper@navy.mil')).toBe('GH')
  })
})
