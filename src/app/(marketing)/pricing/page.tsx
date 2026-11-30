import { Reveal } from '@/components/motion'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PlanGrid } from '@/components/pricing/plan-grid'
import { Button } from '@/components/ui/button'
import { PLAN_DETAILS } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Priced by mailboxes and monthly email volume. Start free with one inbox.',
  alternates: { canonical: '/pricing' },
}

export default async function PricingPage() {
  const supabase = await createClient()
  const { data: plans } = await supabase.from('plan_limits').select('*')

  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <Reveal className="mx-auto max-w-2xl text-center">
        <h1 className="font-display text-[44px] leading-tight font-semibold tracking-tight md:text-[56px]">
          Priced by inboxes, not by seats.
        </h1>
        <p className="text-muted-foreground mt-4 text-[16px]">
          Every plan includes classification, attachment reading, rules, the review queue and full
          run logs. Paid plans add more mailboxes and volume, Slack and CRM webhooks, and approved
          auto-replies.
        </p>
      </Reveal>
      <Reveal delay={0.1} className="mt-14">
        <PlanGrid
          plans={plans ?? []}
          renderAction={(plan) => (
            <Button asChild className="w-full" variant={plan === 'pro' ? 'primary' : 'secondary'}>
              <Link href={`/signup${plan === 'free' ? '' : `?plan=${plan}`}`}>
                {PLAN_DETAILS[plan].cta}
              </Link>
            </Button>
          )}
        />
      </Reveal>
      <p className="text-muted-foreground mt-8 text-center text-[13px]">
        Prices in USD. Upgrade, downgrade or cancel anytime from your workspace settings.
      </p>
      <p className="text-muted-foreground mx-auto mt-2 max-w-xl text-center text-[13px]">
        Mail arrives by forwarding from any provider. Direct Gmail and Microsoft 365 connections
        aren’t included yet: they need each platform’s app verification. AI classification uses your
        own Anthropic API key; without one, keyword rules classify your mail.
      </p>
    </section>
  )
}
