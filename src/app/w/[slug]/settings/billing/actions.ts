'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { fail } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { getStripe, priceForPlan } from '@/lib/billing/stripe'
import { publicEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

const planSchema = z.enum(['pro', 'business'])

export async function startCheckout(slug: string, plan: unknown) {
  const result = await runWorkspaceAction(slug, 'billing.checkout', async (ctx) => {
    assertCan(ctx, 'billing.manage')
    const stripe = getStripe()
    if (!stripe)
      return fail(
        'not_configured',
        'Billing isn’t set up on this deployment yet. See docs/billing.md.',
      )
    const target = planSchema.parse(plan)

    const supabase = await createClient()
    const { data: existing } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id, stripe_subscription_id, status')
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (existing?.stripe_subscription_id && existing.status !== 'canceled') {
      return fail(
        'conflict',
        'You already have a subscription. Use “Manage billing” to change plans.',
      )
    }

    const base = `${publicEnv.appUrl}/w/${slug}/settings/billing`
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceForPlan(target), quantity: 1 }],
      client_reference_id: ctx.workspace.id,
      customer: existing?.stripe_customer_id ?? undefined,
      customer_email: existing?.stripe_customer_id ? undefined : ctx.user.email,
      subscription_data: { metadata: { workspace_id: ctx.workspace.id } },
      allow_promotion_codes: true,
      success_url: `${base}?checkout=success`,
      cancel_url: `${base}?checkout=cancelled`,
    })
    if (!session.url) return fail('unknown', 'Could not start checkout. Please try again.')
    return { ok: true as const, data: session.url }
  })
  if (result.ok) redirect(result.data)
  return result
}

export async function openBillingPortal(slug: string) {
  const result = await runWorkspaceAction(slug, 'billing.portal', async (ctx) => {
    assertCan(ctx, 'billing.manage')
    const stripe = getStripe()
    if (!stripe) return fail('not_configured', 'Billing isn’t set up on this deployment yet.')
    const supabase = await createClient()
    const { data } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!data?.stripe_customer_id)
      return fail('not_found', 'No billing account yet. Choose a plan first.')
    const session = await stripe.billingPortal.sessions.create({
      customer: data.stripe_customer_id,
      return_url: `${publicEnv.appUrl}/w/${slug}/settings/billing`,
    })
    return { ok: true as const, data: session.url }
  })
  if (result.ok) redirect(result.data)
  return result
}
