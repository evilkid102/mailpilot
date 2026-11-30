import 'server-only'
import { optionalEnv } from '@/lib/shared'
import Stripe from 'stripe'
import type { createAdminClient } from '@/lib/supabase/admin'
import type { PlanTier } from '@/lib/supabase/types'

type Admin = ReturnType<typeof createAdminClient>
type PaidPlan = Exclude<PlanTier, 'free'>

export function getStripe(): Stripe | null {
  const key = optionalEnv('STRIPE_SECRET_KEY')
  if (!key || !priceIds()) return null
  return new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000 })
}

function priceIds(): Record<PaidPlan, string> | null {
  const pro = optionalEnv('STRIPE_PRICE_PRO')
  const business = optionalEnv('STRIPE_PRICE_BUSINESS')
  return pro && business ? { pro, business } : null
}

export function priceForPlan(plan: PaidPlan): string {
  const ids = priceIds()
  if (!ids) throw new Error('Stripe prices are not configured')
  return ids[plan]
}

export function planForPrice(priceId: string | undefined): PaidPlan | null {
  const ids = priceIds()
  if (!ids || !priceId) return null
  if (priceId === ids.pro) return 'pro'
  if (priceId === ids.business) return 'business'
  return null
}

const ENTITLED_STATUSES = new Set<Stripe.Subscription.Status>(['active', 'trialing', 'past_due'])

export async function syncSubscription(
  admin: Admin,
  subscription: Stripe.Subscription,
  workspaceId: string,
): Promise<void> {
  const item = subscription.items.data[0]
  const paidPlan = planForPrice(item?.price.id)
  const isEntitled = ENTITLED_STATUSES.has(subscription.status) && paidPlan !== null
  const customerId =
    typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id

  const { error: subError } = await admin.from('subscriptions').upsert({
    workspace_id: workspaceId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    status: subscription.status,
    price_id: item?.price.id ?? null,
    current_period_end: item ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end,
    updated_at: new Date().toISOString(),
  })
  if (subError) throw subError

  const { error: wsError } = await admin
    .from('workspaces')
    .update({ plan: isEntitled ? paidPlan : 'free' })
    .eq('id', workspaceId)
  if (wsError) throw wsError

  await admin.from('activity_log').insert({
    workspace_id: workspaceId,
    action: 'billing.subscription_synced',
    metadata: { status: subscription.status, plan: isEntitled ? paidPlan : 'free' },
  })
}
