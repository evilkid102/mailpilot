'use client'

import { ArrowRight, MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { signUpSchema } from '@/lib/validation'
import { signUp } from '../actions'
import { AuthHeading, FormError } from '../form-parts'

export function SignUpForm({ next }: { next?: string }) {
  const router = useRouter()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: signUpSchema,
    defaultValues: { fullName: '', email: '', password: '' },
    action: (values) => signUp(values, next),
    onSuccess: ({ needsConfirmation }) => {
      if (needsConfirmation) setSentTo(form.getValues('email'))
      else {
        router.replace(next ?? '/onboarding')
        router.refresh()
      }
    },
  })
  const { errors } = form.formState

  if (sentTo) {
    return (
      <div className="text-center">
        <div className="bg-accent-soft text-accent mx-auto mb-5 flex size-12 items-center justify-center rounded-xl">
          <MailCheck className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Check your inbox</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          We sent a confirmation link to <strong className="text-foreground">{sentTo}</strong>.
          Click it to finish setting up your workspace.
        </p>
      </div>
    )
  }

  return (
    <>
      <AuthHeading
        title="Create your account"
        subtitle={
          <>
            Free forever for one person. Already have an account?{' '}
            <Link
              href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}
              className="text-accent font-medium hover:underline"
            >
              Sign in
            </Link>
          </>
        }
      />
      <FormError message={formError} />
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <Field label="Your name" htmlFor="fullName" error={errors.fullName?.message}>
          <Input
            id="fullName"
            autoComplete="name"
            autoFocus
            aria-invalid={!!errors.fullName}
            {...form.register('fullName')}
          />
        </Field>
        <Field label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={!!errors.email}
            {...form.register('email')}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          error={errors.password?.message}
          hint="At least 10 characters."
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...form.register('password')}
          />
        </Field>
        <Button type="submit" size="lg" isLoading={isPending}>
          Create account <ArrowRight />
        </Button>
        <p className="text-muted-foreground text-center text-xs">
          By continuing you agree to the{' '}
          <Link href="/terms" className="underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </>
  )
}
