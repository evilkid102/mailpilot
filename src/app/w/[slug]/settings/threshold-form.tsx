'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { updateReviewThreshold } from './actions'

export function ThresholdForm({
  slug,
  initial,
  isDisabled,
}: {
  slug: string
  initial: number
  isDisabled: boolean
}) {
  const router = useRouter()
  const [value, setValue] = useState(initial)
  const [isPending, start] = useTransition()
  return (
    <div className="flex max-w-xl flex-wrap items-center gap-4">
      <label htmlFor="threshold" className="sr-only">
        Review threshold
      </label>
      <input
        id="threshold"
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        disabled={isDisabled}
        onChange={(e) => setValue(Number(e.target.value))}
        className="accent-brand-600 w-64"
      />
      <span className="tabular w-12 text-[14px] font-medium">{value}%</span>
      {!isDisabled && (
        <Button
          size="sm"
          disabled={value === initial}
          isLoading={isPending}
          onClick={() =>
            start(async () => {
              const r = await updateReviewThreshold(slug, value)
              if (!r.ok) return void toast.error(r.error)
              toast.success('Threshold saved')
              router.refresh()
            })
          }
        >
          Save
        </Button>
      )}
    </div>
  )
}
