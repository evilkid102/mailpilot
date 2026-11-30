'use client'

import { Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/misc'
import { deleteRule, setRuleEnabled } from './actions'

export function RuleRowControls({
  slug,
  ruleId,
  name,
  isEnabled,
  canManage,
}: {
  slug: string
  ruleId: string
  name: string
  isEnabled: boolean
  canManage: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    startTransition(async () => {
      const r = await fn()
      if (!r.ok) return void toast.error(r.error)
      toast.success(msg)
      router.refresh()
    })
  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={isEnabled}
        disabled={!canManage || isPending}
        onCheckedChange={(v) =>
          run(() => setRuleEnabled(slug, ruleId, v), v ? 'Rule enabled' : 'Rule paused')
        }
        aria-label={`${isEnabled ? 'Disable' : 'Enable'} ${name}`}
      />
      {canManage && (
        <ConfirmDialog
          trigger={
            <Button size="icon-sm" variant="ghost" aria-label={`Delete ${name}`}>
              <Trash2 />
            </Button>
          }
          title={`Delete “${name}”?`}
          description="Emails already processed keep their results. Future emails won’t run this rule."
          confirmLabel="Delete rule"
          isPending={isPending}
          onConfirm={() => run(() => deleteRule(slug, ruleId), 'Rule deleted')}
        />
      )}
    </div>
  )
}
