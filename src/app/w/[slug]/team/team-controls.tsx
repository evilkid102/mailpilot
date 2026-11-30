'use client'

import { Check, Copy, MoreHorizontal, UserPlus, X } from 'lucide-react'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Select,
} from '@/components/ui/menu'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { inviteSchema } from '@/lib/validation'
import { changeRole, inviteMember, removeMember, revokeInvitation } from './actions'

export function InviteDialog({ slug, canInviteAdmin }: { slug: string; canInviteAdmin: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const [result, setResult] = useState<{ link: string; emailed: boolean } | null>(null)
  const [isCopied, setIsCopied] = useState(false)
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: inviteSchema,
    defaultValues: { email: '', role: 'member' },
    action: (values) => inviteMember(slug, values),
    onSuccess: (data) => setResult(data),
  })
  const { errors } = form.formState
  const role = form.watch('role')

  function close(open: boolean) {
    setIsOpen(open)
    if (!open) {
      setResult(null)
      setIsCopied(false)
      form.reset()
    }
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link)
      setIsCopied(true)
    } catch {
      toast.error('Couldn’t copy automatically. Select the link and copy it manually.')
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus /> Invite teammate
        </Button>
      </DialogTrigger>
      <DialogContent>
        {result ? (
          <>
            <DialogHeader
              title="Invitation created"
              description={
                result.emailed
                  ? `We emailed ${form.getValues('email')} an invitation. You can also share this link:`
                  : 'Email sending isn’t configured, so share this link with your teammate directly. It expires in 7 days.'
              }
            />
            <div className="flex gap-2">
              <Input
                readOnly
                value={result.link}
                aria-label="Invitation link"
                onFocus={(e) => e.target.select()}
                className="font-mono text-[12px]"
              />
              <Button variant="secondary" onClick={() => copy(result.link)} aria-label="Copy link">
                {isCopied ? <Check /> : <Copy />}
              </Button>
            </div>
            <DialogFooter>
              <Button onClick={() => close(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader
              title="Invite a teammate"
              description="They’ll get access to this workspace once they accept."
            />
            <FormError message={formError} />
            <form onSubmit={onSubmit} noValidate className="grid gap-4">
              <Field label="Email" htmlFor="invite-email" error={errors.email?.message}>
                <Input
                  id="invite-email"
                  type="email"
                  autoFocus
                  aria-invalid={!!errors.email}
                  {...form.register('email')}
                />
              </Field>
              <Field
                label="Role"
                htmlFor="invite-role"
                hint={canInviteAdmin ? undefined : 'Admins are available on the Business plan.'}
              >
                <Select
                  id="invite-role"
                  value={role}
                  onValueChange={(v) => form.setValue('role', v as 'member' | 'admin')}
                  options={[
                    { value: 'member', label: 'Member' },
                    ...(canInviteAdmin ? [{ value: 'admin', label: 'Admin' }] : []),
                  ]}
                />
              </Field>
              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => close(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={isPending}>
                  Send invitation
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function MemberActions({
  slug,
  member,
  canPromote,
}: {
  slug: string
  member: { id: string; name: string; role: string }
  canPromote: boolean
}) {
  const [isPending, startTransition] = useTransition()
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      const r = await fn()
      if (r.ok) toast.success(success)
      else toast.error(r.error ?? 'Something went wrong.')
    })

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Manage ${member.name}`}
          isLoading={isPending}
        >
          {!isPending && <MoreHorizontal />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {member.role === 'member' && canPromote && (
          <DropdownMenuItem
            onSelect={() =>
              run(() => changeRole(slug, member.id, 'admin'), `${member.name} is now an admin`)
            }
          >
            Make admin
          </DropdownMenuItem>
        )}
        {member.role === 'admin' && (
          <DropdownMenuItem
            onSelect={() =>
              run(() => changeRole(slug, member.id, 'member'), `${member.name} is now a member`)
            }
          >
            Change to member
          </DropdownMenuItem>
        )}
        <ConfirmDialog
          trigger={
            <DropdownMenuItem isDestructive onSelect={(e) => e.preventDefault()}>
              <X /> Remove from workspace
            </DropdownMenuItem>
          }
          title={`Remove ${member.name}?`}
          description="They’ll lose access immediately. Their confirmed matches and notes stay in the audit trail."
          confirmLabel="Remove"
          onConfirm={() => run(() => removeMember(slug, member.id), `${member.name} removed`)}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function RevokeInviteButton({
  slug,
  invitationId,
  email,
}: {
  slug: string
  invitationId: string
  email: string
}) {
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      size="sm"
      variant="ghost"
      isLoading={isPending}
      onClick={() =>
        startTransition(async () => {
          const r = await revokeInvitation(slug, invitationId)
          if (r.ok) toast.success(`Invitation to ${email} revoked`)
          else toast.error(r.error)
        })
      }
    >
      Revoke
    </Button>
  )
}
