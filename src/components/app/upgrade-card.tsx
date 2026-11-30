import { Lock } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export function UpgradeCard({
  slug,
  plan,
  title,
  description,
}: {
  slug: string
  plan: 'Pro' | 'Business'
  title: string
  description: string
}) {
  return (
    <div className="border-border-strong bg-surface-muted/40 flex flex-col items-center rounded-lg border border-dashed px-6 py-10 text-center">
      <span className="bg-accent-soft text-accent mb-3 flex size-9 items-center justify-center rounded-full">
        <Lock className="size-4" />
      </span>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-muted-foreground mt-1 max-w-sm text-[13px]">{description}</p>
      <Button asChild size="sm" className="mt-4">
        <Link href={`/w/${slug}/settings/billing`}>Upgrade to {plan}</Link>
      </Button>
    </div>
  )
}
