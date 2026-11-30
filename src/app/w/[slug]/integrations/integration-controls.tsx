'use client'

import { Copy, PauseCircle, PlayCircle, Plus, Trash2, Zap } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
import { Button } from '@/components/ui/button'
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/misc'
import {
  createDestination,
  deleteDestination,
  setDestinationActive,
  testDestination,
} from './actions'

export function NewDestinationDialog({ slug }: { slug: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<'slack' | 'webhook'>('slack')
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [secret, setSecret] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, start] = useTransition()
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) {
          setSecret(null)
          setError(null)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus /> Add integration
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader
          title="Add an integration"
          description="Rules can notify Slack or send each processed email to a webhook (CRM, Zapier, Make, n8n, your API)."
        />
        {secret ? (
          <div className="border-brand-200 bg-brand-50 dark:border-brand-800 dark:bg-brand-500/10 space-y-2 rounded-lg border p-3">
            <p className="text-[13px] font-medium">
              Signing secret: copy it now, it won’t be shown again.
            </p>
            <div className="flex gap-2">
              <Input
                readOnly
                value={secret}
                aria-label="Signing secret"
                className="money text-[12px]"
              />
              <Button
                size="icon"
                variant="secondary"
                aria-label="Copy"
                onClick={() =>
                  navigator.clipboard.writeText(secret).then(() => toast.success('Copied'))
                }
              >
                <Copy />
              </Button>
            </div>
            <p className="text-muted-foreground text-[12px]">
              Verify the X-MailPilot-Signature header with it (docs/integrations.md).
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            <FormError message={error} />
            <Segmented
              aria-label="Type"
              value={kind}
              onChange={(v) => setKind(v as 'slack' | 'webhook')}
              options={[
                { value: 'slack', label: 'Slack' },
                { value: 'webhook', label: 'Webhook' },
              ]}
            />
            <Field label="Name" htmlFor="d-name">
              <Input
                id="d-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={kind === 'slack' ? '#accounts channel' : 'HubSpot via Zapier'}
              />
            </Field>
            <Field
              label={kind === 'slack' ? 'Slack incoming-webhook URL' : 'Webhook URL'}
              htmlFor="d-url"
              hint="Stored encrypted. Only a masked version is shown afterwards."
            >
              <Input
                id="d-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={
                  kind === 'slack'
                    ? 'https://hooks.slack.com/services/…'
                    : 'https://hooks.zapier.com/…'
                }
              />
            </Field>
          </div>
        )}
        <DialogFooter>
          {!secret && (
            <Button
              isLoading={isPending}
              disabled={!name.trim() || !url.trim()}
              onClick={() =>
                start(async () => {
                  setError(null)
                  const r = await createDestination(slug, { kind, name, url })
                  if (!r.ok) return void setError(r.fieldErrors?.url ?? r.error)
                  router.refresh()
                  if (r.data.secret) setSecret(r.data.secret)
                  else {
                    toast.success('Slack connected')
                    setOpen(false)
                  }
                })
              }
            >
              Save
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DestinationActions({
  slug,
  id,
  name,
  isActive,
}: {
  slug: string
  id: string
  name: string
  isActive: boolean
}) {
  const router = useRouter()
  const [isPending, start] = useTransition()
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const r = await fn()
      if (!r.ok) toast.error(r.error)
      else toast.success(msg)
      router.refresh()
    })
  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant="secondary"
        disabled={isPending}
        onClick={() => act(() => testDestination(slug, id), 'Test delivered')}
      >
        <Zap /> Test
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={isPending}
        onClick={() =>
          act(() => setDestinationActive(slug, id, !isActive), isActive ? 'Paused' : 'Resumed')
        }
      >
        {isActive ? <PauseCircle /> : <PlayCircle />} {isActive ? 'Pause' : 'Resume'}
      </Button>
      <ConfirmDialog
        trigger={
          <Button size="icon-sm" variant="ghost" aria-label={`Delete ${name}`}>
            <Trash2 />
          </Button>
        }
        title={`Delete ${name}?`}
        description="Rules that use it will skip that action (and log why) until you pick another destination."
        confirmLabel="Delete"
        isPending={isPending}
        onConfirm={() => act(() => deleteDestination(slug, id), 'Deleted')}
      />
    </div>
  )
}
