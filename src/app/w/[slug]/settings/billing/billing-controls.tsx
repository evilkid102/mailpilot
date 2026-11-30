'use client'

import { useEffect, useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { PlanTier } from '@/lib/supabase/types'
import { openBillingPortal, startCheckout } from './actions'

const ORDER: PlanTier[] = ['free', 'pro', 'business']

interface PlanButtonProps {
  slug: string
  plan: PlanTier
  currentPlan: PlanTier
  canManage: boolean
  isBillingEnabled: boolean
  hasSubscription: boolean
}

export function PlanButton({
  slug,
  plan,
  currentPlan,
  canManage,
  isBillingEnabled,
  hasSubscription,
}: PlanButtonProps) {
  const [isPending, startTransition] = useTransition()
  if (plan === currentPlan)
    return (
      <Button variant="secondary" className="w-full" disabled>
        Current plan
      </Button>
    )
  const isUpgrade = ORDER.indexOf(plan) > ORDER.indexOf(currentPlan)

  if (!canManage)
    return (
      <Button variant="secondary" className="w-full" disabled>
        Owner only
      </Button>
    )
  if (!isBillingEnabled)
    return (
      <Button
        variant="secondary"
        className="w-full"
        disabled
        title="Stripe isn’t configured on this deployment"
      >
        Billing not enabled
      </Button>
    )
  if (plan === 'free' || hasSubscription) {
    return (
      <Button
        variant="secondary"
        className="w-full"
        isLoading={isPending}
        onClick={() =>
          startTransition(async () => {
            const r = await openBillingPortal(slug)
            if (r && !r.ok) toast.error(r.error)
          })
        }
      >
        {plan === 'free' ? 'Downgrade' : isUpgrade ? 'Upgrade' : 'Switch'} in billing portal
      </Button>
    )
  }
  return (
    <Button
      variant={isUpgrade ? 'primary' : 'secondary'}
      className="w-full"
      isLoading={isPending}
      onClick={() =>
        startTransition(async () => {
          const r = await startCheckout(slug, plan)
          if (r && !r.ok) toast.error(r.error)
        })
      }
    >
      {isUpgrade ? `Upgrade to ${plan === 'pro' ? 'Pro' : 'Business'}` : 'Switch plan'}
    </Button>
  )
}

export function ManageBillingButton({ slug }: { slug: string }) {
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      size="sm"
      variant="secondary"
      isLoading={isPending}
      onClick={() =>
        startTransition(async () => {
          const r = await openBillingPortal(slug)
          if (r && !r.ok) toast.error(r.error)
        })
      }
    >
      Manage billing
    </Button>
  )
}

export function CheckoutNotice({ status }: { status?: string }) {
  useEffect(() => {
    if (status === 'success')
      toast.success('Payment received. Your plan updates within a few seconds.')
    if (status === 'cancelled') toast('Checkout cancelled. No changes were made.')
  }, [status])
  return null
}
