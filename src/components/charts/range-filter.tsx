'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'
import { Segmented } from '@/components/ui/misc'

export function RangeFilter({ value }: { value: 7 | 30 | 90 }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [isPending, startTransition] = useTransition()
  return (
    <div aria-busy={isPending}>
      <Segmented
        aria-label="Date range"
        value={String(value) as '7' | '30' | '90'}
        onChange={(v) => {
          const next = new URLSearchParams(params.toString())
          next.set('range', v)
          startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }))
        }}
        options={[
          { value: '7', label: '7 days' },
          { value: '30', label: '30 days' },
          { value: '90', label: '90 days' },
        ]}
      />
    </div>
  )
}
