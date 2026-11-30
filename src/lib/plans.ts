import type { PlanTier } from '@/lib/supabase/types'

export const PLAN_DETAILS: Record<
  PlanTier,
  { name: string; tagline: string; highlights: string[]; cta: string }
> = {
  free: {
    name: 'Free',
    tagline: 'Try automated triage on one inbox.',
    highlights: [
      '1 mailbox',
      '300 emails / month',
      '5 rules',
      'Classification & routing',
      '100 AI calls / month',
    ],
    cta: 'Start free',
  },
  pro: {
    name: 'Pro',
    tagline: 'For small teams sharing an inbox.',
    highlights: [
      '3 mailboxes',
      '5,000 emails / month',
      '50 rules',
      'Slack & CRM webhooks',
      '5,000 AI calls / month',
      '5 team members',
    ],
    cta: 'Start Pro',
  },
  business: {
    name: 'Business',
    tagline: 'For operations across departments.',
    highlights: [
      '15 mailboxes',
      '50,000 emails / month',
      'Unlimited rules',
      'Approved auto-replies',
      '50,000 AI calls / month',
      '20 team members',
    ],
    cta: 'Start Business',
  },
}

export function formatLimit(value: number | null, unit = ''): string {
  if (value === null) return 'Unlimited'
  return `${value.toLocaleString('en-US')}${unit ? ` ${unit}` : ''}`
}
