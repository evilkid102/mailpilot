'use client'

import { useIsClient } from '@/lib/hooks/use-is-client'

const PRESETS = {
  long: { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' },
  short: { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' },
  time: { hour: 'numeric', minute: '2-digit' },
  day: { weekday: 'long', day: 'numeric', month: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

export function LocalTime({
  iso,
  format = 'short',
  className,
}: {
  iso: string
  format?: keyof typeof PRESETS
  className?: string
}) {
  const isClient = useIsClient()
  return (
    <time dateTime={iso} className={className}>
      {isClient ? new Intl.DateTimeFormat(undefined, PRESETS[format]).format(new Date(iso)) : ' '}
    </time>
  )
}
