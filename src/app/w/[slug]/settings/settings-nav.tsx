'use client'

import { motion } from 'motion/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const TABS = [
  { label: 'General', path: '' },
  { label: 'Plan & billing', path: '/billing' },
]

export function SettingsNav({ slug }: { slug: string }) {
  const pathname = usePathname()
  const base = `/w/${slug}/settings`
  return (
    <nav aria-label="Settings sections" className="border-border flex gap-1 border-b">
      {TABS.map((t) => {
        const href = base + t.path
        const isActive = pathname === href
        return (
          <Link
            key={t.label}
            href={href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'relative px-3 pt-1 pb-2.5 text-[13.5px] font-medium transition-colors',
              isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
            {isActive && (
              <motion.span
                layoutId="settings-tab"
                className="bg-accent absolute inset-x-2 -bottom-px h-0.5 rounded-full"
                transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
              />
            )}
          </Link>
        )
      })}
    </nav>
  )
}
