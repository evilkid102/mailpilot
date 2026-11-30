'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { Select } from '@/components/ui/menu'
import { setWorkspacePlan, setWorkspaceStatus } from './actions'

export function WorkspaceAdminControls({
  workspaceId,
  plan,
  status,
}: {
  workspaceId: string
  plan: string
  status: string
}) {
  const [isPending, startTransition] = useTransition()
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    startTransition(async () => {
      const r = await fn()
      if (r.ok) toast.success(msg)
      else toast.error(r.error ?? 'Failed')
    })
  return (
    <div className="flex gap-2" aria-busy={isPending}>
      <Select
        size="sm"
        className="w-28"
        aria-label="Plan"
        value={plan}
        onValueChange={(v) => run(() => setWorkspacePlan(workspaceId, v), `Plan set to ${v}`)}
        options={[
          { value: 'free', label: 'Free' },
          { value: 'pro', label: 'Pro' },
          { value: 'business', label: 'Business' },
        ]}
      />
      <Select
        size="sm"
        className="w-32"
        aria-label="Status"
        value={status}
        onValueChange={(v) => run(() => setWorkspaceStatus(workspaceId, v), `Workspace ${v}`)}
        options={[
          { value: 'active', label: 'Active' },
          { value: 'suspended', label: 'Suspended' },
        ]}
      />
    </div>
  )
}
