import { describe, expect, test } from 'vitest'
import { safeRedirectPath } from './safe-redirect'

describe('safeRedirectPath', () => {
  test.each(['/w/acme/inbox', '/onboarding', '/invite/abc?x=1'])(
    'allows same-origin path %s',
    (p) => {
      expect(safeRedirectPath(p)).toBe(p)
    },
  )

  test.each([
    '//evil.com',
    'https://evil.com',
    '/\\evil.com',
    'javascript:alert(1)',
    '/a\r\nSet-Cookie:x',
    null,
    42,
  ])('rejects unsafe destination %s', (p) => {
    expect(safeRedirectPath(p)).toBe('/onboarding')
  })
})
