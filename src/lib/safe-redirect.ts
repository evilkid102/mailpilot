export function safeRedirectPath(next: unknown, fallback = '/onboarding'): string {
  if (typeof next !== 'string' || next.length > 512) return fallback
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  if (/[\r\n]/.test(next)) return fallback
  return next
}
