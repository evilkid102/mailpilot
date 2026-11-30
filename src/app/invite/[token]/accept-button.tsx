'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { acceptInvitation } from '@/app/onboarding/actions'

export function AcceptInviteButton({ token }: { token: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      size="lg"
      className="w-full"
      isLoading={isPending}
      onClick={() =>
        startTransition(async () => {
          const result = await acceptInvitation(token)
          if (!result.ok) {
            toast.error(result.error)
            return
          }
          toast.success('Welcome aboard!')
          router.replace(`/w/${result.data.slug}`)
        })
      }
    >
      Accept invitation
    </Button>
  )
}
