'use client'

import { ArrowRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { slugify, workspaceSchema } from '@/lib/validation'
import { FormError } from '../(auth)/form-parts'
import { createWorkspace } from './actions'

export function CreateWorkspaceForm() {
  const router = useRouter()
  const [isSlugEdited, setIsSlugEdited] = useState(false)
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: workspaceSchema,
    defaultValues: { name: '', slug: '' },
    action: createWorkspace,
    onSuccess: ({ slug }) => {
      router.replace(`/w/${slug}?welcome=1`)
      router.refresh()
    },
  })
  const { errors } = form.formState
  const nameField = form.register('name')

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormError message={formError} />
      <Field label="Company or team name" htmlFor="name" error={errors.name?.message}>
        <Input
          id="name"
          placeholder="Northwind Coffee"
          autoFocus
          aria-invalid={!!errors.name}
          {...nameField}
          onChange={(e) => {
            void nameField.onChange(e)
            if (!isSlugEdited)
              form.setValue('slug', slugify(e.target.value), {
                shouldValidate: form.formState.isSubmitted,
              })
          }}
        />
      </Field>
      <Field label="Workspace URL" htmlFor="slug" error={errors.slug?.message}>
        <div className="border-border bg-surface-muted focus-within:border-brand-400 focus-within:ring-brand-400/20 flex items-center rounded-md border shadow-xs focus-within:ring-3">
          <span className="text-muted-foreground pl-3 text-sm">postpilot.app/w/</span>
          <Input
            id="slug"
            className="border-0 bg-transparent pl-0.5 shadow-none focus-visible:ring-0"
            aria-invalid={!!errors.slug}
            {...form.register('slug', { onChange: () => setIsSlugEdited(true) })}
          />
        </div>
      </Field>
      <Button type="submit" size="lg" isLoading={isPending} className="mt-2">
        Create workspace <ArrowRight />
      </Button>
    </form>
  )
}
