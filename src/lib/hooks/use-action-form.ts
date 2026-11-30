'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useTransition } from 'react'
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type Resolver,
} from 'react-hook-form'
import type { z } from 'zod'

type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: string; fieldErrors?: Record<string, string> }

export function useActionForm<TSchema extends z.ZodType<FieldValues>, TResult>(options: {
  schema: TSchema
  defaultValues: DefaultValues<z.input<TSchema> & FieldValues>
  action: (values: z.output<TSchema>) => Promise<Result<TResult>>
  onSuccess?: (data: TResult) => void
}) {
  const form = useForm<z.input<TSchema> & FieldValues, unknown, z.output<TSchema> & FieldValues>({
    resolver: zodResolver(options.schema as never) as unknown as Resolver<
      z.input<TSchema> & FieldValues,
      unknown,
      z.output<TSchema> & FieldValues
    >,
    defaultValues: options.defaultValues,
    mode: 'onTouched',
  })
  const [formError, setFormError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      const result = await options.action(values)
      if (result.ok) {
        options.onSuccess?.(result.data)
        return
      }
      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          form.setError(field as Path<z.input<TSchema> & FieldValues>, { message })
        }
      }
      setFormError(result.error)
    })
  })

  return { form, onSubmit, formError, isPending }
}
