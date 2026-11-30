'use client'

import { initials } from '@/lib/shared'
import { motion } from 'motion/react'
import { Switch as SwitchPrimitive } from 'radix-ui'
import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const AVATAR_TONES = [
  'bg-brand-100 text-brand-800',
  'bg-sky-100 text-sky-800',
  'bg-emerald-100 text-emerald-800',
  'bg-violet-100 text-violet-800',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-800',
]

function toneFor(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length]!
}

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizes = {
    xs: 'size-5 text-[9px]',
    sm: 'size-6 text-[10px]',
    md: 'size-8 text-xs',
    lg: 'size-11 text-sm',
  }
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        sizes[size],
        toneFor(name),
        className,
      )}
    >
      {initials(name) || '?'}
    </span>
  )
}

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'data-[state=checked]:bg-accent peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-zinc-300 transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-700',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow-xs transition-transform duration-200 ease-[var(--ease-out-quint)] data-[state=checked]:translate-x-[18px]" />
    </SwitchPrimitive.Root>
  )
}

interface SegmentedProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: ReactNode; count?: number }>
  'aria-label': string
  className?: string
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  ...aria
}: SegmentedProps<T>) {
  const layoutId = useId()
  return (
    <div
      role="tablist"
      aria-label={aria['aria-label']}
      className={cn('bg-surface-muted inline-flex rounded-lg p-0.5', className)}
    >
      {options.map((o) => {
        const isActive = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative rounded-md px-3 py-1 text-[13px] font-medium transition-colors',
              isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                className="bg-surface absolute inset-0 rounded-md shadow-xs"
                transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {o.label}
              {o.count !== undefined && (
                <span className="tabular text-muted-foreground text-[11.5px]">{o.count}</span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode
  title: string
  description: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}
    >
      <div className="border-border bg-surface text-muted-foreground shadow-card mb-4 flex size-11 items-center justify-center rounded-xl border [&_svg]:size-5">
        {icon}
      </div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-muted-foreground mt-1 max-w-sm text-[13px]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
