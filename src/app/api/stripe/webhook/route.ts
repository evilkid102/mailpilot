import { optionalEnv } from '@/lib/shared'
import { NextResponse, type NextRequest } from 'next/server'
import type Stripe from 'stripe'
import { getStripe, syncSubscription } from '@/lib/billing/stripe'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Stripe webhook. Verifies the signature against the raw body, then mirrors subscription state.
 * Handlers are idempotent (upserts), so Stripe retries and out-of-order delivery are safe.
 */
export async function POST(request: NextRequest) {
  const stripe = getStripe()
  const secret = optionalEnv('STRIPE_WEBHOOK_SECRET')
  if (!stripe || !secret)
    return NextResponse.json({ error: 'Billing not configured' }, { status: 501 })

  const signature = request.headers.get('stripe-signature')
  if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 400 })

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  try {
    const admin = createAdminClient()
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object
        const workspaceId = session.client_reference_id
        if (
          session.mode === 'subscription' &&
          workspaceId &&
          typeof session.subscription === 'string'
        ) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription)
          await syncSubscription(admin, subscription, workspaceId)
        }
        break
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object
        const workspaceId = subscription.metadata.workspace_id
        if (workspaceId) await syncSubscription(admin, subscription, workspaceId)
        break
      }
      default:
        break
    }
    return NextResponse.json({ received: true })
  } catch (err) {
    console.error('[stripe.webhook]', event.type, err instanceof Error ? err.message : 'unknown')
    return NextResponse.json({ error: 'Handler failed' }, { status: 500 })
  }
}
