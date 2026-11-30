'use client'

import { Copy, FlaskConical, KeyRound, PauseCircle, PlayCircle, Plus, Trash2 } from 'lucide-react'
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
import { Field, Input, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/menu'
import {
  createMailbox,
  deleteMailbox,
  rotateMailboxUrl,
  sendTestEmail,
  setMailboxPaused,
} from './actions'

const SAMPLES = [
  {
    label: 'Supplier invoice',
    fromName: 'Coastline Office Supplies',
    fromAddress: 'accounts@coastline-supplies.example',
    subject: 'Tax invoice INV-30211 for December',
    body: 'Hi team,\n\nPlease find our tax invoice INV-30211 for $642.80, due 21 December.\n\nThanks,\nRuth',
  },
  {
    label: 'Unhappy customer',
    fromName: 'Grace Whitfield',
    fromAddress: 'grace@whitfield.example',
    subject: 'Still waiting on my refund, not happy',
    body: 'This is the third time I have asked. It is unacceptable. Please refund me today.',
  },
  {
    label: 'Sales enquiry',
    fromName: 'Priya Raman',
    fromAddress: 'priya@greenleaf.example',
    subject: 'Quote for monthly bookkeeping?',
    body: 'Hi, we are a café with 6 staff. Could you send pricing for bookkeeping and BAS?',
  },
]

export function UrlNotice({ url }: { url: string }) {
  return (
    <div className="border-brand-200 bg-brand-50 dark:border-brand-800 dark:bg-brand-500/10 space-y-2 rounded-lg border p-3">
      <p className="text-[13px] font-medium">
        Inbound URL: copy it now. For security it won’t be shown again (you can rotate it later).
      </p>
      <div className="flex gap-2">
        <Input
          readOnly
          value={url}
          aria-label="Inbound URL"
          className="money text-[12px]"
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          size="icon"
          variant="secondary"
          aria-label="Copy URL"
          onClick={() =>
            navigator.clipboard.writeText(url).then(
              () => toast.success('Copied'),
              () => toast.error('Copy failed'),
            )
          }
        >
          <Copy />
        </Button>
      </div>
    </div>
  )
}

export function NewMailboxDialog({
  slug,
  openInitially = false,
}: {
  slug: string
  openInitially?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(openInitially)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, start] = useTransition()
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setUrl(null)
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus /> Add mailbox
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader
          title="Add a forwarding mailbox"
          description="MailPilot gives you a secret inbound URL. Point your email provider’s inbound webhook (or a forwarding rule) at it."
        />
        {url ? (
          <UrlNotice url={url} />
        ) : (
          <div className="grid gap-4">
            <FormError message={error} />
            <Field label="Name" htmlFor="mb-name">
              <Input
                id="mb-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Accounts inbox"
              />
            </Field>
            <Field
              label="Address it receives for (optional)"
              htmlFor="mb-address"
              hint="For your reference, e.g. accounts@yourcompany.com"
            >
              <Input
                id="mb-address"
                type="email"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </Field>
          </div>
        )}
        <DialogFooter>
          {!url && (
            <Button
              isLoading={isPending}
              disabled={!name.trim()}
              onClick={() =>
                start(async () => {
                  const r = await createMailbox(slug, { name, address })
                  if (!r.ok) return void setError(r.error)
                  setUrl(r.data.url)
                  router.refresh()
                })
              }
            >
              Create mailbox
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function MailboxActions({
  slug,
  mailboxId,
  name,
  isPaused,
  canManage,
}: {
  slug: string
  mailboxId: string
  name: string
  isPaused: boolean
  canManage: boolean
}) {
  const router = useRouter()
  const [isPending, start] = useTransition()
  const [url, setUrl] = useState<string | null>(null)
  if (!canManage) return null
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const r = await fn()
      if (!r.ok) return void toast.error(r.error)
      toast.success(msg)
      router.refresh()
    })
  return (
    <div className="flex flex-wrap items-center gap-1">
      <ConfirmDialog
        trigger={
          <Button size="sm" variant="ghost">
            <KeyRound /> New URL
          </Button>
        }
        title="Issue a new inbound URL?"
        description="The current URL stops working immediately. Update your email provider with the new one."
        confirmLabel="Issue new URL"
        isDestructive={false}
        isPending={isPending}
        onConfirm={() =>
          start(async () => {
            const r = await rotateMailboxUrl(slug, mailboxId)
            if (!r.ok) return void toast.error(r.error)
            setUrl(r.data.url)
          })
        }
      />
      <Button
        size="sm"
        variant="ghost"
        disabled={isPending}
        onClick={() =>
          act(() => setMailboxPaused(slug, mailboxId, !isPaused), isPaused ? 'Resumed' : 'Paused')
        }
      >
        {isPaused ? <PlayCircle /> : <PauseCircle />} {isPaused ? 'Resume' : 'Pause'}
      </Button>
      <ConfirmDialog
        trigger={
          <Button size="icon-sm" variant="ghost" aria-label={`Delete ${name}`}>
            <Trash2 />
          </Button>
        }
        title={`Delete ${name}?`}
        description="All emails received through this mailbox, their attachments and run history are deleted."
        confirmLabel="Delete mailbox"
        isPending={isPending}
        onConfirm={() => act(() => deleteMailbox(slug, mailboxId), 'Mailbox deleted')}
      />
      <Dialog open={url !== null} onOpenChange={(o) => !o && setUrl(null)}>
        <DialogContent>
          <DialogHeader title="New inbound URL" />
          {url && <UrlNotice url={url} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function TestEmailDialog({
  slug,
  mailboxes,
}: {
  slug: string
  mailboxes: Array<{ value: string; label: string }>
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ mailboxId: mailboxes[0]?.value ?? '', ...SAMPLES[0]! })
  const [error, setError] = useState<string | null>(null)
  const [isPending, start] = useTransition()
  const mailboxId = mailboxes.some((m) => m.value === form.mailboxId)
    ? form.mailboxId
    : (mailboxes[0]?.value ?? '')
  if (mailboxes.length === 0) return null
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <FlaskConical /> Send a test email
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader
          title="Send a test email"
          description="It goes through the same pipeline as real mail: classification, your rules and their actions."
        />
        <FormError message={error} />
        <div className="flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <Button
              key={s.label}
              size="sm"
              variant="ghost"
              onClick={() => setForm((f) => ({ ...f, ...s }))}
            >
              {s.label}
            </Button>
          ))}
        </div>
        <div className="grid gap-3">
          <Field label="Mailbox" htmlFor="te-mailbox">
            <Select
              id="te-mailbox"
              value={mailboxId}
              onValueChange={(v) => setForm((f) => ({ ...f, mailboxId: v }))}
              options={mailboxes}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="From name" htmlFor="te-from-name">
              <Input
                id="te-from-name"
                value={form.fromName}
                onChange={(e) => setForm((f) => ({ ...f, fromName: e.target.value }))}
              />
            </Field>
            <Field label="From address" htmlFor="te-from">
              <Input
                id="te-from"
                type="email"
                value={form.fromAddress}
                onChange={(e) => setForm((f) => ({ ...f, fromAddress: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Subject" htmlFor="te-subject">
            <Input
              id="te-subject"
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
            />
          </Field>
          <Field label="Message" htmlFor="te-body">
            <Textarea
              id="te-body"
              rows={5}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button
            isLoading={isPending}
            onClick={() =>
              start(async () => {
                setError(null)
                const r = await sendTestEmail(slug, { ...form, mailboxId })
                if (!r.ok) return void setError(r.error)
                toast.success('Processed. Opening the result.')
                setOpen(false)
                router.push(`/w/${slug}/inbox/${r.data.emailId}`)
              })
            }
          >
            Send & process
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
