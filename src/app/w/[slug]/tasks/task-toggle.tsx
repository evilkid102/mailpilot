'use client'

import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { setTaskDone } from './actions'

export function TaskToggle({
  slug,
  taskId,
  isDone,
  title,
}: {
  slug: string
  taskId: string
  isDone: boolean
  title: string
}) {
  const router = useRouter()
  const [isPending, start] = useTransition()
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.88 }}
      disabled={isPending}
      aria-pressed={isDone}
      aria-label={`${isDone ? 'Reopen' : 'Complete'} “${title}”`}
      onClick={() =>
        start(async () => {
          const r = await setTaskDone(slug, taskId, !isDone)
          if (!r.ok) return void toast.error(r.error)
          router.refresh()
        })
      }
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors',
        isDone
          ? 'border-emerald-500 bg-emerald-500 text-white'
          : 'border-border-strong hover:border-brand-500',
      )}
    >
      {isDone && <Check className="size-3.5" />}
    </motion.button>
  )
}
