'use client'

import { ChevronsLeft } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogoMark } from '@/components/brand'
import { Tooltip } from '@/components/ui/menu'
import { cn } from '@/lib/utils'
import { AUTOMATION_NAV, MAIN_NAV, SETTINGS_NAV, type NavCountKey, type NavItem } from './nav-items'

export interface SidebarProps {
  workspace: { name: string; slug: string; plan: string; isDemo: boolean }
  counts: Record<NavCountKey, number>
  isCollapsed: boolean
  onToggleCollapsed?: () => void
}

export function Sidebar({ workspace, counts, isCollapsed, onToggleCollapsed }: SidebarProps) {
  const pathname = usePathname()
  const base = `/w/${workspace.slug}`
  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)

  return (
    <nav aria-label="Main" className="bg-ink-950 flex h-full flex-col text-zinc-300">
      <div
        className={cn('flex h-14 items-center gap-2.5 px-4', isCollapsed && 'justify-center px-0')}
      >
        <LogoMark className="size-7 shrink-0" />
        {!isCollapsed && (
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold text-white">
              {workspace.name}
            </span>
            <span className="block text-[11px] text-zinc-500 capitalize">
              {workspace.isDemo ? 'Demo workspace' : `${workspace.plan} plan`}
            </span>
          </span>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
        <ul className="space-y-0.5">
          {MAIN_NAV.map((item) => (
            <NavLink
              key={item.label}
              item={item}
              href={base + item.path}
              isActive={isActive(base + item.path, item.path === '')}
              count={item.countKey ? counts[item.countKey] : undefined}
              isCollapsed={isCollapsed}
            />
          ))}
        </ul>

        <NavSection
          title="Automation"
          items={AUTOMATION_NAV}
          base={base}
          isActive={isActive}
          isCollapsed={isCollapsed}
        />
        <div>
          {!isCollapsed && (
            <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
              Workspace
            </p>
          )}
          <ul className="space-y-0.5">
            {SETTINGS_NAV.map((item) => (
              <NavLink
                key={item.label}
                item={item}
                href={base + item.path}
                isActive={isActive(base + item.path)}
                isCollapsed={isCollapsed}
              />
            ))}
          </ul>
        </div>
      </div>

      {onToggleCollapsed && (
        <div className="border-t border-white/5 p-2.5">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200',
              isCollapsed && 'justify-center px-0',
            )}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronsLeft
              className={cn(
                'size-4 transition-transform duration-200',
                isCollapsed && 'rotate-180',
              )}
            />
            {!isCollapsed && 'Collapse'}
          </button>
        </div>
      )}
    </nav>
  )
}

function NavLink({
  item,
  href,
  isActive,
  count,
  isCollapsed,
}: {
  item: NavItem
  href: string
  isActive: boolean
  count?: number
  isCollapsed: boolean
}) {
  const Icon = item.icon
  const link = (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'group relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] font-medium transition-colors',
        isActive ? 'text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100',
        isCollapsed && 'justify-center px-0',
      )}
    >
      {isActive && (
        <motion.span
          layoutId="sidebar-active"
          className="absolute inset-0 rounded-md bg-white/[0.08] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
          transition={{ type: 'spring', bounce: 0.12, duration: 0.4 }}
        />
      )}
      {isActive && !isCollapsed && (
        <span className="bg-spark-400 absolute top-2 bottom-2 -left-2.5 w-[3px] rounded-r" />
      )}
      <Icon
        className={cn(
          'relative size-[17px] shrink-0 transition-colors',
          isActive ? 'text-brand-300' : 'text-zinc-500 group-hover:text-zinc-300',
        )}
      />
      {!isCollapsed && <span className="relative truncate">{item.label}</span>}
      {!isCollapsed && count !== undefined && count > 0 && (
        <span
          className={cn(
            'tabular relative ml-auto rounded-full px-1.5 text-[11px]',
            item.countKey === 'failed'
              ? 'bg-red-500/20 text-red-200'
              : 'bg-spark-400/20 text-spark-200',
          )}
        >
          {count}
        </span>
      )}
    </Link>
  )
  return (
    <li>
      {isCollapsed ? (
        <Tooltip content={item.label} side="right">
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </li>
  )
}

function NavSection({
  title,
  items,
  base,
  isActive,
  isCollapsed,
}: {
  title: string
  items: NavItem[]
  base: string
  isActive: (href: string, exact?: boolean) => boolean
  isCollapsed: boolean
}) {
  return (
    <div>
      {!isCollapsed && (
        <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
          {title}
        </p>
      )}
      <ul className="space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.label}
            item={item}
            href={base + item.path}
            isActive={isActive(base + item.path)}
            isCollapsed={isCollapsed}
          />
        ))}
      </ul>
    </div>
  )
}
