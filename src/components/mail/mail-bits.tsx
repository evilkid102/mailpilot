import { ArrowUp, Frown, Meh, Smile } from 'lucide-react'
import { Badge, Dot, type BadgeTone } from '@/components/ui/badge'
import type { EmailStatus, ExecutionStatus, Sentiment, Urgency } from '@/lib/supabase/types'
import { cn } from '@/lib/utils'

export const EMAIL_STATUS: Record<
  EmailStatus,
  { label: string; tone: BadgeTone; description: string }
> = {
  new: { label: 'New', tone: 'neutral', description: 'Received, waiting to be processed.' },
  processing: { label: 'Processing', tone: 'accent', description: 'The automation is running.' },
  needs_review: {
    label: 'Needs review',
    tone: 'amber',
    description: 'Low confidence or no rule routed it. A person should check it.',
  },
  routed: { label: 'Routed', tone: 'blue', description: 'Sent to a department by a rule.' },
  done: { label: 'Done', tone: 'green', description: 'Handled.' },
  failed: { label: 'Failed', tone: 'red', description: 'The automation failed. See the run log.' },
}

export const RUN_STATUS: Record<ExecutionStatus, { label: string; tone: BadgeTone }> = {
  queued: { label: 'Queued', tone: 'neutral' },
  running: { label: 'Running', tone: 'accent' },
  succeeded: { label: 'Succeeded', tone: 'green' },
  failed: { label: 'Retrying', tone: 'amber' },
  dead: { label: 'Failed', tone: 'red' },
}

export function StatusBadge({ status, className }: { status: EmailStatus; className?: string }) {
  const meta = EMAIL_STATUS[status]
  return (
    <Badge tone={meta.tone} className={className} title={meta.description}>
      <Dot />
      {meta.label}
    </Badge>
  )
}

export function RunStatusBadge({
  status,
  className,
}: {
  status: ExecutionStatus
  className?: string
}) {
  const meta = RUN_STATUS[status]
  return (
    <Badge tone={meta.tone} className={className}>
      <Dot className={status === 'running' ? 'animate-pulse' : undefined} />
      {meta.label}
    </Badge>
  )
}

export function UrgencyBadge({ urgency }: { urgency: Urgency | null }) {
  if (urgency !== 'high') return null
  return (
    <Badge tone="red" title="High urgency">
      <ArrowUp /> Urgent
    </Badge>
  )
}

const SENTIMENT_ICON = { positive: Smile, neutral: Meh, negative: Frown } as const

export function SentimentIcon({
  sentiment,
  className,
}: {
  sentiment: Sentiment | null
  className?: string
}) {
  if (!sentiment) return null
  const Icon = SENTIMENT_ICON[sentiment]
  return (
    <span
      title={`Sentiment: ${sentiment}`}
      className={cn(
        'inline-flex items-center',
        sentiment === 'negative'
          ? 'text-red-600 dark:text-red-400'
          : sentiment === 'positive'
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">Sentiment: {sentiment}</span>
    </span>
  )
}

export function CategoryChip({
  name,
  color,
  className,
}: {
  name: string
  color: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'border-border bg-surface inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap',
        className,
      )}
    >
      <span className="size-2 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {name}
    </span>
  )
}

export function ConfidenceMeter({ value }: { value: number | null }) {
  if (value === null) return null
  const pct = Math.round(value * 100)
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[11.5px]"
      title="Classification confidence"
    >
      <span className="bg-surface-muted h-1.5 w-12 overflow-hidden rounded-full" aria-hidden>
        <span
          className={cn(
            'block h-full rounded-full',
            pct >= 75 ? 'bg-emerald-500' : pct >= 60 ? 'bg-brand-500' : 'bg-amber-500',
          )}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="tabular text-muted-foreground">{pct}%</span>
    </span>
  )
}
