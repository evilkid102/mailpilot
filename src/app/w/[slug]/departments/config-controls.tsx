'use client'

import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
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
import { deleteDepartment, saveCategory, saveDepartment, setCategoryArchived } from './actions'

function useSave(onDone: () => void) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, start] = useTransition()
  const save = (
    fn: () => Promise<{ ok: boolean; error?: string; fieldErrors?: Record<string, string> }>,
    msg: string,
  ) =>
    start(async () => {
      setError(null)
      const r = await fn()
      if (!r.ok)
        return void setError(
          r.fieldErrors ? Object.values(r.fieldErrors)[0]! : (r.error ?? 'Something went wrong.'),
        )
      toast.success(msg)
      onDone()
      router.refresh()
    })
  return { error, isPending, save }
}

export function DepartmentDialog({
  slug,
  dept,
}: {
  slug: string
  dept?: { id: string; name: string; description: string; notifyEmail: string }
}) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState({
    name: dept?.name ?? '',
    description: dept?.description ?? '',
    notifyEmail: dept?.notifyEmail ?? '',
  })
  const { error, isPending, save } = useSave(() => setOpen(false))
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {dept ? (
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${dept.name}`}>
            <Pencil />
          </Button>
        ) : (
          <Button size="sm">
            <Plus /> Add department
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader title={dept ? 'Edit department' : 'Add a department'} />
        <FormError message={error} />
        <div className="grid gap-4">
          <Field label="Name" htmlFor="dep-name">
            <Input
              id="dep-name"
              value={v.name}
              onChange={(e) => setV({ ...v, name: e.target.value })}
            />
          </Field>
          <Field label="Description" htmlFor="dep-desc">
            <Input
              id="dep-desc"
              value={v.description}
              onChange={(e) => setV({ ...v, description: e.target.value })}
            />
          </Field>
          <Field
            label="Notification email (optional)"
            htmlFor="dep-email"
            hint="Used by the “Send notification email” action when sending to the department."
          >
            <Input
              id="dep-email"
              type="email"
              value={v.notifyEmail}
              onChange={(e) => setV({ ...v, notifyEmail: e.target.value })}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button
            isLoading={isPending}
            onClick={() =>
              save(() => saveDepartment(slug, dept?.id ?? null, v), 'Department saved')
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DeleteDepartment({ slug, id, name }: { slug: string; id: string; name: string }) {
  const { isPending, save } = useSave(() => undefined)
  return (
    <ConfirmDialog
      trigger={
        <Button size="icon-sm" variant="ghost" aria-label={`Delete ${name}`}>
          <Trash2 />
        </Button>
      }
      title={`Delete ${name}?`}
      description="Emails routed here become unrouted. Rules that route to it must be changed first."
      confirmLabel="Delete"
      isPending={isPending}
      onConfirm={() => save(() => deleteDepartment(slug, id), 'Department deleted')}
    />
  )
}

export function CategoryDialog({
  slug,
  cat,
}: {
  slug: string
  cat?: {
    id: string
    key: string
    name: string
    description: string
    keywords: string
    color: string
  }
}) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState({
    key: cat?.key ?? '',
    name: cat?.name ?? '',
    description: cat?.description ?? '',
    keywords: cat?.keywords ?? '',
    color: cat?.color ?? '#64748B',
  })
  const { error, isPending, save } = useSave(() => setOpen(false))
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {cat ? (
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${cat.name}`}>
            <Pencil />
          </Button>
        ) : (
          <Button size="sm">
            <Plus /> Add category
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader
          title={cat ? 'Edit category' : 'Add a category'}
          description="The description tells the AI what belongs here. Keywords drive the no-AI classifier and act as hints."
        />
        <FormError message={error} />
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_160px_110px]">
            <Field label="Name" htmlFor="cat-name">
              <Input
                id="cat-name"
                value={v.name}
                onChange={(e) =>
                  setV({
                    ...v,
                    name: e.target.value,
                    key: cat
                      ? v.key
                      : e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '_')
                          .replace(/^_+|_+$/g, '')
                          .slice(0, 40),
                  })
                }
              />
            </Field>
            <Field
              label="Key"
              htmlFor="cat-key"
              hint={cat ? 'Fixed once created' : 'Used in rules'}
            >
              <Input
                id="cat-key"
                className="money"
                value={v.key}
                disabled={Boolean(cat)}
                onChange={(e) => setV({ ...v, key: e.target.value })}
              />
            </Field>
            <Field label="Colour" htmlFor="cat-color">
              <Input
                id="cat-color"
                type="color"
                className="h-9 p-1"
                value={v.color}
                onChange={(e) => setV({ ...v, color: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Description" htmlFor="cat-desc">
            <Textarea
              id="cat-desc"
              rows={2}
              value={v.description}
              onChange={(e) => setV({ ...v, description: e.target.value })}
            />
          </Field>
          <Field label="Keywords (comma separated)" htmlFor="cat-kw">
            <Input
              id="cat-kw"
              value={v.keywords}
              onChange={(e) => setV({ ...v, keywords: e.target.value })}
              placeholder="invoice, amount due, remittance"
            />
          </Field>
        </div>
        <DialogFooter>
          <Button
            isLoading={isPending}
            onClick={() => save(() => saveCategory(slug, cat?.id ?? null, v), 'Category saved')}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ArchiveCategory({
  slug,
  id,
  isArchived,
}: {
  slug: string
  id: string
  isArchived: boolean
}) {
  const { isPending, save } = useSave(() => undefined)
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      disabled={isPending}
      aria-label={isArchived ? 'Restore category' : 'Archive category'}
      onClick={() =>
        save(() => setCategoryArchived(slug, id, !isArchived), isArchived ? 'Restored' : 'Archived')
      }
    >
      {isArchived ? <ArchiveRestore /> : <Archive />}
    </Button>
  )
}
