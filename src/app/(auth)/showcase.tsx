'use client'

import { Check, Clock } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

const ROWS = [
  {
    subject: 'Tax invoice INV-30211',
    from: 'Coastline Office Supplies',
    outcome: 'Invoice → Accounts Payable',
    ok: true,
  },
  {
    subject: 'Quote for monthly bookkeeping?',
    from: 'Priya Raman',
    outcome: 'Lead → Sales · reply drafted',
    ok: true,
  },
  {
    subject: 'Re: my account',
    from: 'Unknown sender',
    outcome: 'Low confidence → review queue',
    ok: false,
  },
] as const

export function AuthShowcase() {
  const shouldReduce = useReducedMotion()
  return (
    <aside aria-hidden className="bg-ink-950 relative hidden overflow-hidden lg:block">
      <div className="absolute inset-0 bg-[radial-gradient(55%_50%_at_75%_15%,rgb(91_79_217/0.38),transparent_70%)]" />
      <div className="relative flex h-full flex-col justify-center px-14 xl:px-20">
        <p className="font-display text-[40px] leading-[1.08] font-semibold tracking-tight text-white xl:text-[48px]">
          Every email,
          <br />
          <span className="text-brand-300">sorted before you open it.</span>
        </p>
        <p className="mt-4 max-w-md text-[15px] text-zinc-400">
          Classified, read, routed and logged, with people in charge of every reply.
        </p>
        <div className="mt-12 max-w-lg space-y-2.5">
          {ROWS.map((r, i) => (
            <motion.div
              key={r.subject}
              initial={{ opacity: 0, y: shouldReduce ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 + i * 0.3, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-[13px]"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-zinc-100">{r.subject}</span>
                <span className="block truncate text-[12px] text-zinc-500">{r.from}</span>
              </span>
              <span
                className={
                  r.ok
                    ? 'flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300'
                    : 'flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300'
                }
              >
                {r.ok ? <Check className="size-3" /> : <Clock className="size-3" />}
                {r.outcome}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </aside>
  )
}
