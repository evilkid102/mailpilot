'use client'

import { Menu as MenuIcon, Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/menu'
import { useStoredValue } from '@/lib/hooks/use-stored-value'
import { Breadcrumbs } from './breadcrumbs'
import { NotificationCenter, type NotificationItem } from './notification-center'
import type { NavCountKey } from './nav-items'
import { Sidebar } from './sidebar'
import { UserMenu } from './user-menu'

interface AppShellProps {
  workspace: { name: string; slug: string; plan: string; isDemo: boolean }
  user: { id: string; name: string; email: string }
  counts: Record<NavCountKey, number>
  aiMode: 'live' | 'demo'
  notifications: NotificationItem[]
  children: ReactNode
}

const COLLAPSE_KEY = 'mp-sidebar-collapsed'

export function AppShell({
  workspace,
  user,
  counts,
  aiMode,
  notifications,
  children,
}: AppShellProps) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useStoredValue(COLLAPSE_KEY)
  const isCollapsed = collapsed === '1'
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setIsMobileOpen(false)
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="bg-background flex h-dvh overflow-hidden">
        <motion.aside
          initial={false}
          animate={{ width: isCollapsed ? 64 : 252 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="hidden shrink-0 md:block"
        >
          <Sidebar
            workspace={workspace}
            counts={counts}
            isCollapsed={isCollapsed}
            onToggleCollapsed={() => setCollapsed(isCollapsed ? '0' : '1')}
          />
        </motion.aside>

        <AnimatePresence>
          {isMobileOpen && (
            <>
              <motion.div
                className="fixed inset-0 z-40 bg-zinc-950/50 md:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileOpen(false)}
              />
              <motion.aside
                className="fixed inset-y-0 left-0 z-50 w-[272px] md:hidden"
                initial={{ x: -290 }}
                animate={{ x: 0 }}
                exit={{ x: -290 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <Sidebar workspace={workspace} counts={counts} isCollapsed={false} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="flex min-w-0 flex-1 flex-col">
          {workspace.isDemo && (
            <div className="bg-ink-900 flex items-center justify-center gap-2 px-4 py-1.5 text-center text-[12.5px] text-zinc-300">
              <Sparkles className="text-brand-300 size-3.5 shrink-0" />
              <span className="sm:hidden">Demo company · fictional data</span>
              <span className="hidden sm:inline">
                You’re exploring a shared demo workspace with fictional emails. It resets nightly.
              </span>
              <Link
                href="/signup"
                className="text-brand-300 shrink-0 font-medium underline-offset-2 hover:underline"
              >
                Create your own →
              </Link>
            </div>
          )}
          <header className="border-border bg-surface/80 flex h-14 shrink-0 items-center gap-3 border-b px-4 backdrop-blur md:px-6">
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open navigation"
            >
              <MenuIcon />
            </Button>
            <Breadcrumbs slug={workspace.slug} workspaceName={workspace.name} />
            <div className="ml-auto flex items-center gap-1.5">
              {aiMode === 'demo' && (
                <span
                  className="hidden rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 lg:inline dark:border-amber-900 dark:bg-amber-500/10 dark:text-amber-300"
                  title="Set ANTHROPIC_API_KEY to classify and draft with Claude. Until then, keyword rules classify emails and replies use templates."
                >
                  AI off · keyword rules
                </span>
              )}
              <NotificationCenter items={notifications} slug={workspace.slug} />
              <UserMenu user={user} slug={workspace.slug} />
            </div>
          </header>
          <main id="main" className="min-h-0 flex-1 overflow-y-auto">
            {children}
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}
