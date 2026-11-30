'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { resetPasswordSchema } from '@/lib/validation'
import { updatePassword } from '../actions'
import { AuthHeading, FormError } from '../form-parts'

export default function ResetPasswordPage() {
  const router = useRouter()
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: resetPasswordSchema,
    defaultValues: { password: '', confirm: '' },
    action: updatePassword,
    onSuccess: () => router.replace('/onboarding'),
  })
  const { errors } = form.formState

  return (
    <>
      <AuthHeading
        title="Choose a new password"
        subtitle="Use at least 10 characters. A passphrase works well."
      />
      <FormError message={formError} />
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <Field label="New password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            autoFocus
            aria-invalid={!!errors.password}
            {...form.register('password')}
          />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            {...form.register('confirm')}
          />
        </Field>
        <Button type="submit" size="lg" isLoading={isPending}>
          Update password
        </Button>
      </form>
    </>
  )
}
