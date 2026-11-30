'use client'

import { PlayCircle } from 'lucide-react'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { signInToDemo } from '@/app/(auth)/actions'
import { Button } from '@/components/ui/button'

export function DemoButton() {
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      size="lg"
      variant="secondary"
      isLoading={isPending}
      onClick={() =>
        startTransition(async () => {
          const r = await signInToDemo()
          if (r && !r.ok) toast.error(r.error)
        })
      }
    >
      {!isPending && <PlayCircle />} Explore the live demo
    </Button>
  )
}
