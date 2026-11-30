'use client'

import { ArrowLeft, MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { forgotPasswordSchema } from '@/lib/validation'
import { requestPasswordReset } from '../actions'
import { AuthHeading, FormError } from '../form-parts'

export default function ForgotPasswordPage() {
  const [isSent, setIsSent] = useState(false)
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: forgotPasswordSchema,
    defaultValues: { email: '' },
    action: requestPasswordReset,
    onSuccess: () => setIsSent(true),
  })
  const { errors } = form.formState

  return (
    <>
      <Link
        href="/login"
        className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1 text-[13px]"
      >
        <ArrowLeft className="size-3.5" /> Back to sign in
      </Link>
      {isSent ? (
        <div role="status">
          <div className="bg-accent-soft text-accent mb-5 flex size-12 items-center justify-center rounded-xl">
            <MailCheck className="size-6" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            If an account exists for{' '}
            <strong className="text-foreground">{form.getValues('email')}</strong>, you’ll get a
            link to reset your password in a minute or two.
          </p>
        </div>
      ) : (
        <>
          <AuthHeading
            title="Reset your password"
            subtitle="Enter your email and we’ll send you a secure reset link."
          />
          <FormError message={formError} />
          <form onSubmit={onSubmit} noValidate className="grid gap-4">
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                aria-invalid={!!errors.email}
                {...form.register('email')}
              />
            </Field>
            <Button type="submit" size="lg" isLoading={isPending}>
              Send reset link
            </Button>
          </form>
        </>
      )}
    </>
  )
}
