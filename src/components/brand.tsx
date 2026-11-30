import Link from 'next/link'
import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <rect width="32" height="32" rx="9" className="fill-brand-600" />
      <rect x="7" y="10" width="18" height="13" rx="2.5" className="fill-white" />
      <path
        d="m7.8 11 8.2 6.2 8.2-6.2"
        fill="none"
        className="stroke-brand-600"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="24.5"
        cy="9"
        r="3"
        className="fill-spark-400 stroke-brand-600"
        strokeWidth="1.5"
      />
    </svg>
  )
}

export function Logo({
  href = '/',
  className,
  inverted,
}: {
  href?: string
  className?: string
  inverted?: boolean
}) {
  return (
    <Link
      href={href}
      className={cn('inline-flex items-center gap-2', className)}
      aria-label="MailPilot home"
    >
      <LogoMark />
      <span
        className={cn(
          'font-display text-[18px] font-semibold tracking-tight',
          inverted ? 'text-white' : 'text-foreground',
        )}
      >
        MailPilot
      </span>
    </Link>
  )
}
