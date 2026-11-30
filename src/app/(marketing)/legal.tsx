import type { ReactNode } from 'react'

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="text-foreground/90 [&_h2]:text-foreground mx-auto max-w-2xl px-6 py-20 text-[15px] leading-relaxed [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-[18px] [&_h2]:font-semibold [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
      <h1 className="font-display text-foreground text-[44px] leading-tight">{title}</h1>
      <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900 dark:border-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
        Template: review with a lawyer and replace the bracketed details before launch.
      </p>
      {children}
    </article>
  )
}
