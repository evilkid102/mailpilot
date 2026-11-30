const SECONDS_PER_MINUTE = 60
const SECONDS_PER_HOUR = 3_600
const SECONDS_PER_DAY = 86_400

/** Formats an amount held in minor units (cents) — money is never stored as floats. */
export function formatCurrency(amountMinor: number, currency = 'USD', locale = 'en-US'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amountMinor / 100)
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '—'
  const seconds = Math.round(totalSeconds)
  if (seconds < SECONDS_PER_MINUTE) return `${seconds}s`
  if (seconds < SECONDS_PER_HOUR) {
    const m = Math.floor(seconds / SECONDS_PER_MINUTE)
    const s = seconds % SECONDS_PER_MINUTE
    return s ? `${m}m ${s}s` : `${m}m`
  }
  if (seconds < SECONDS_PER_DAY) {
    const h = Math.floor(seconds / SECONDS_PER_HOUR)
    const m = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)
    return m ? `${h}h ${m}m` : `${h}h`
  }
  const d = Math.floor(seconds / SECONDS_PER_DAY)
  const h = Math.floor((seconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR)
  return h ? `${d}d ${h}h` : `${d}d`
}

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', SECONDS_PER_DAY],
  ['hour', SECONDS_PER_HOUR],
  ['minute', SECONDS_PER_MINUTE],
]

export function formatRelativeTime(
  date: Date | string,
  now: Date = new Date(),
  locale = 'en-US',
): string {
  const target = typeof date === 'string' ? new Date(date) : date
  const diffSeconds = Math.round((target.getTime() - now.getTime()) / 1000)
  if (Math.abs(diffSeconds) < 45) return 'just now'
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(diffSeconds) >= size) return rtf.format(Math.round(diffSeconds / size), unit)
  }
  return rtf.format(Math.round(diffSeconds / SECONDS_PER_MINUTE), 'minute')
}

export function initials(nameOrEmail: string): string {
  const base = nameOrEmail.split('@')[0] ?? ''
  const parts = base.split(/[\s._-]+/).filter(Boolean)
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}
