'use client'

import { AnimatedNumber } from '@/components/motion'
import { formatDuration } from '@/lib/shared'
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { Tooltip } from '@/components/ui/menu'
import { cn } from '@/lib/utils'

interface KpiCardProps {
  label: string
  value: number | null
  kind?: 'number' | 'decimal' | 'duration' | 'percent' | 'hours'
  delta?: number | null
  isIncreaseGood?: boolean
  hint?: string
  footer?: ReactNode
}

const FORMATTERS = {
  number: (n: number) => Math.round(n).toLocaleString('en-US'),
  decimal: (n: number) => n.toFixed(1),
  duration: (n: number) => formatDuration(n),
  percent: (n: number) => `${Math.round(n)}%`,
  hours: (n: number) => `${n.toFixed(1)} h`,
} as const

export function KpiCard({
  label,
  value,
  kind = 'number',
  delta,
  isIncreaseGood = true,
  hint,
  footer,
}: KpiCardProps) {
  const hasDelta =
    delta !== null && delta !== undefined && Number.isFinite(delta) && Math.abs(delta) >= 0.5
  const isUp = (delta ?? 0) > 0
  const isGood = isUp === isIncreaseGood
  return (
    <div className="border-border bg-surface shadow-card hover:shadow-pop group h-full rounded-lg border p-4 transition-[box-shadow,transform] duration-200 hover:-translate-y-px">
      <div className="text-muted-foreground flex items-center gap-1.5 text-[12.5px] font-medium">
        {label}
        {hint && (
          <Tooltip content={hint}>
            <button
              type="button"
              aria-label={`About ${label}`}
              className="text-muted-foreground/60 hover:text-foreground"
            >
              <Info className="size-3.5" />
            </button>
          </Tooltip>
        )}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-[26px] leading-none font-semibold tracking-tight">
          {value === null ? (
            <span className="text-muted-foreground">-</span>
          ) : (
            <AnimatedNumber value={value} format={FORMATTERS[kind]} />
          )}
        </span>
        {hasDelta && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11.5px] font-medium',
              isGood
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
            )}
          >
            {isUp ? (
              <ArrowUpRight className="size-3" aria-hidden />
            ) : (
              <ArrowDownRight className="size-3" aria-hidden />
            )}
            <span className="sr-only">{isUp ? 'Up' : 'Down'}</span>
            {Math.abs(delta!).toFixed(0)}%
          </span>
        )}
      </div>
      {footer && <div className="text-muted-foreground mt-2 text-[12px]">{footer}</div>}
    </div>
  )
}
