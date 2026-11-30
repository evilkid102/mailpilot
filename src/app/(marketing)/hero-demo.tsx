'use client'

import { Building2, Check, FileText, Hash, Mail, RotateCcw, Sparkles } from 'lucide-react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const STEPS = [
  { icon: Mail, label: 'Email received', detail: 'accounts@ · Coastline Office Supplies' },
  { icon: FileText, label: 'Attachment read', detail: 'INV-30211.pdf · 1 page' },
  { icon: Sparkles, label: 'Classified: Invoice', detail: '94% confidence · $642.80 due 21 Dec' },
  {
    icon: Building2,
    label: 'Routed to Accounts Payable',
    detail: 'Task: “Enter bill” due in 3 days',
  },
  { icon: Hash, label: 'Slack: #accounts notified', detail: 'Delivered · 312 ms' },
]
const STEP_MS = 850

export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const isInView = useInView(ref, { once: true, margin: '-80px' })
  const reduceMotion = useReducedMotion()
  const [animated, setAnimated] = useState(0)
  const [run, setRun] = useState(0)
  const step = reduceMotion ? STEPS.length : animated

  useEffect(() => {
    if (!isInView || reduceMotion) return
    const timers = STEPS.map((_, i) => setTimeout(() => setAnimated(i + 1), (i + 1) * STEP_MS))
    return () => timers.forEach(clearTimeout)
  }, [isInView, reduceMotion, run])

  return (
    <div
      ref={ref}
      className="relative"
      aria-label="Animated example of an invoice email being read, classified, routed and announced in Slack"
    >
      <div className="border-border bg-surface shadow-pop rounded-2xl border p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="font-display text-[15px] font-semibold">Tax invoice INV-30211</p>
            <p className="text-muted-foreground text-[12px]">
              from accounts@coastline-supplies.example
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAnimated(0)
              setRun((r) => r + 1)
            }}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[12px]"
          >
            <RotateCcw className="size-3.5" /> Replay
          </button>
        </div>
        <ol className="relative space-y-2.5">
          <span aria-hidden className="bg-border absolute top-4 bottom-4 left-[17px] w-px" />
          {STEPS.map((s, i) => {
            const done = step > i
            const active = step === i
            return (
              <li key={s.label} className="relative flex items-start gap-3">
                <motion.span
                  animate={done ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                  transition={{ duration: 0.35 }}
                  className={cn(
                    'relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-300',
                    done
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : active
                        ? 'border-brand-400 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
                        : 'border-border bg-surface text-muted-foreground',
                  )}
                >
                  {done ? <Check className="size-4" /> : <s.icon className="size-4" />}
                </motion.span>
                <span
                  className={cn(
                    'pt-1.5 transition-opacity duration-300',
                    step >= i ? 'opacity-100' : 'opacity-40',
                  )}
                >
                  <span className="block text-[13.5px] font-medium">{s.label}</span>
                  <AnimatePresence>
                    {done && (
                      <motion.span
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="text-muted-foreground block text-[12px]"
                      >
                        {s.detail}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </li>
            )
          })}
        </ol>
      </div>
      <AnimatePresence>
        {step >= STEPS.length && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="border-border bg-surface shadow-pop absolute -right-3 -bottom-6 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px]"
          >
            <span className="bg-spark-100 text-spark-700 flex size-7 items-center justify-center rounded-full">
              <Check className="size-4" />
            </span>
            <span>
              <span className="font-medium">Handled in 2.8 s</span>
              <span className="text-muted-foreground block text-[11.5px]">
                5 steps logged · nothing needed a person
              </span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
