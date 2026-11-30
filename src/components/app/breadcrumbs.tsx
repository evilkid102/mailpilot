'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { SEGMENT_LABELS } from './nav-items'

interface BreadcrumbsProps {
  slug: string
  workspaceName: string
}

export function Breadcrumbs({ slug, workspaceName }: BreadcrumbsProps) {
  const pathname = usePathname()
  const base = `/w/${slug}`
  const segments = pathname.slice(base.length).split('/').filter(Boolean)
  const crumbs = segments.map((segment, i) => ({
    href: `${base}/${segments.slice(0, i + 1).join('/')}`,
    label: SEGMENT_LABELS[segment] ?? 'Details',
  }))
  const shown = crumbs.length ? crumbs : [{ href: base, label: 'Overview' }]

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1 text-[13.5px]">
        <li className="hidden truncate sm:block">
          <Link
            href={base}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {workspaceName}
          </Link>
        </li>
        {shown.map((c, i) => {
          const isLast = i === shown.length - 1
          return (
            <li key={c.href + c.label} className="flex min-w-0 items-center gap-1">
              <ChevronRight className="text-border-strong hidden size-3.5 sm:block" aria-hidden />
              {isLast ? (
                <span aria-current="page" className="text-foreground truncate font-medium">
                  {c.label}
                </span>
              ) : (
                <Link
                  href={c.href}
                  className="text-muted-foreground hover:text-foreground truncate transition-colors"
                >
                  {c.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
