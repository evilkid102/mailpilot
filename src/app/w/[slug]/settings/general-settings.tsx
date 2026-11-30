'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { z } from 'zod'
import { workspaceSchema } from '@/lib/validation'

const settingsSchema = z.object({ name: workspaceSchema.shape.name })
import { deleteWorkspace, updateWorkspaceSettings } from './actions'

export function GeneralSettingsForm({
  slug,
  initial,
  isDisabled,
}: {
  slug: string
  initial: { name: string }
  isDisabled: boolean
}) {
  const router = useRouter()
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: settingsSchema,
    defaultValues: initial,
    action: (values) => updateWorkspaceSettings(slug, values),
    onSuccess: () => {
      toast.success('Settings saved')
      form.reset(form.getValues())
      router.refresh()
    },
  })
  const { errors, isDirty } = form.formState

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4">
      <FormError message={formError} />
      <fieldset disabled={isDisabled} className="grid gap-4">
        <Field label="Workspace name" htmlFor="ws-name" error={errors.name?.message}>
          <Input id="ws-name" aria-invalid={!!errors.name} {...form.register('name')} />
        </Field>
      </fieldset>
      {!isDisabled && (
        <div>
          <Button type="submit" isLoading={isPending} disabled={!isDirty}>
            Save changes
          </Button>
        </div>
      )}
    </form>
  )
}

export function DangerZone({ slug }: { slug: string }) {
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  return (
    <Card className="border-red-200 dark:border-red-900/60">
      <CardHeader>
        <div>
          <CardTitle className="text-red-700 dark:text-red-400">Danger zone</CardTitle>
          <CardDescription>
            Permanently delete this workspace, including all mailboxes, emails, attachments, rules
            and run history.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <Dialog
          onOpenChange={() => {
            setConfirmation('')
            setError(null)
          }}
        >
          <DialogTrigger asChild>
            <Button variant="danger">Delete workspace</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader
              title="Delete this workspace?"
              description={
                <>
                  This can’t be undone. Type{' '}
                  <strong className="text-foreground font-mono">{slug}</strong> to confirm.
                </>
              }
            />
            <FormError message={error} />
            <Input
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              aria-label="Workspace URL confirmation"
              autoComplete="off"
            />
            <DialogFooter>
              <Button
                variant="danger"
                disabled={confirmation !== slug}
                isLoading={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await deleteWorkspace(slug, confirmation)
                    if (r && !r.ok) setError(r.error)
                  })
                }
              >
                Delete permanently
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
