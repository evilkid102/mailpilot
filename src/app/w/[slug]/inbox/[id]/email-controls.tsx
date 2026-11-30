'use client'

import { Check, Copy, RefreshCw, RotateCcw, Send, Sparkles, Wand2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, Textarea } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Select,
} from '@/components/ui/menu'
import type { ReplyDraft } from '@/lib/supabase/types'
import {
  generateDraft,
  rerunAutomation,
  rewriteDraft,
  saveDraft,
  sendDraft,
  setDraftStatus,
  updateTriage,
} from '../actions'
import { retryRun } from '../../runs/actions'

type Option = { value: string; label: string }
const NONE = '__none__'

function useAction() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success?: string) =>
    startTransition(async () => {
      const r = await fn()
      if (!r.ok) return void toast.error(r.error ?? 'Something went wrong.')
      if (success) toast.success(success)
      router.refresh()
    })
  return { isPending, run }
}

export function TriagePanel({
  slug,
  emailId,
  categoryId,
  departmentId,
  assignedTo,
  categories,
  departments,
  members,
}: {
  slug: string
  emailId: string
  categoryId: string | null
  departmentId: string | null
  assignedTo: string | null
  categories: Option[]
  departments: Option[]
  members: Option[]
}) {
  const { isPending, run } = useAction()
  const set = (patch: Record<string, string | null>, msg: string) =>
    run(() => updateTriage(slug, emailId, patch), msg)
  return (
    <div className="space-y-3">
      <Field
        label="Category"
        htmlFor="t-category"
        hint="Changing it marks the category as set by a person."
      >
        <Select
          id="t-category"
          value={categoryId ?? NONE}
          disabled={isPending}
          onValueChange={(v) => set({ categoryId: v === NONE ? null : v }, 'Category updated')}
          options={[{ value: NONE, label: 'Uncategorised' }, ...categories]}
        />
      </Field>
      <Field label="Department" htmlFor="t-department">
        <Select
          id="t-department"
          value={departmentId ?? NONE}
          disabled={isPending}
          onValueChange={(v) => set({ departmentId: v === NONE ? null : v }, 'Routed')}
          options={[{ value: NONE, label: 'Not routed' }, ...departments]}
        />
      </Field>
      <Field label="Assigned to" htmlFor="t-assignee">
        <Select
          id="t-assignee"
          value={assignedTo ?? NONE}
          disabled={isPending}
          onValueChange={(v) => set({ assignedTo: v === NONE ? null : v }, 'Assignment updated')}
          options={[{ value: NONE, label: 'Nobody' }, ...members]}
        />
      </Field>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          size="sm"
          disabled={isPending}
          onClick={() => set({ status: 'done' }, 'Marked as done')}
        >
          <Check /> Mark done
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={isPending}
          onClick={() => set({ status: 'needs_review' }, 'Moved to review')}
        >
          Needs review
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={isPending}
          onClick={() => run(() => rerunAutomation(slug, emailId), 'Automation re-ran')}
        >
          <RefreshCw /> Re-run automation
        </Button>
      </div>
    </div>
  )
}

export function RetryRunButton({ slug, runId }: { slug: string; runId: string }) {
  const { isPending, run } = useAction()
  return (
    <Button
      size="sm"
      variant="secondary"
      isLoading={isPending}
      onClick={() => run(() => retryRun(slug, runId), 'Retried')}
    >
      <RotateCcw /> Retry
    </Button>
  )
}

export function DraftsPanel({
  slug,
  emailId,
  drafts,
  aiMode,
}: {
  slug: string
  emailId: string
  drafts: ReplyDraft[]
  aiMode: 'live' | 'demo'
}) {
  const { isPending, run } = useAction()
  const [instructions, setInstructions] = useState('')
  const open = drafts.filter((d) => d.status !== 'sent' && d.status !== 'rejected')
  const done = drafts.filter((d) => d.status === 'sent' || d.status === 'rejected')
  return (
    <div className="space-y-4">
      {open.map((d) => (
        <DraftEditor key={d.id + d.updated_at} slug={slug} draft={d} />
      ))}
      <div className="border-border space-y-2 rounded-lg border border-dashed p-3">
        <label htmlFor="draft-instructions" className="text-[13px] font-medium">
          Draft a reply{' '}
          {aiMode === 'demo' && (
            <span className="text-muted-foreground font-normal">(template: AI not configured)</span>
          )}
        </label>
        <Textarea
          id="draft-instructions"
          rows={2}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Optional guidance, e.g. “Apologise and offer a call on Thursday”"
        />
        <Button
          size="sm"
          isLoading={isPending}
          onClick={() =>
            run(() => generateDraft(slug, emailId, instructions), 'Draft ready for review')
          }
        >
          <Sparkles /> Generate draft
        </Button>
      </div>
      {done.length > 0 && (
        <ul className="text-muted-foreground space-y-1 text-[12.5px]">
          {done.map((d) => (
            <li key={d.id} className="flex items-center gap-2">
              <Badge tone={d.status === 'sent' ? 'green' : 'neutral'}>
                {d.status === 'sent' ? 'Sent' : 'Rejected'}
              </Badge>
              <span className="truncate">{d.body.split('\n').find((l) => l.trim()) ?? ''}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DraftEditor({ slug, draft }: { slug: string; draft: ReplyDraft }) {
  const { isPending, run } = useAction()
  const [body, setBody] = useState(draft.body)
  const dirty = body !== draft.body
  const isApproved = draft.status === 'approved'
  return (
    <div className="border-border bg-surface space-y-2 rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <Badge tone={isApproved ? 'green' : draft.status === 'failed' ? 'red' : 'amber'}>
          {isApproved
            ? 'Approved'
            : draft.status === 'failed'
              ? 'Send failed'
              : 'Awaiting approval'}
        </Badge>
        <span className="text-muted-foreground text-[12px]">
          {draft.source === 'ai' ? 'AI draft' : draft.source === 'template' ? 'Template' : 'Manual'}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" className="ml-auto" disabled={isPending}>
              <Wand2 /> Rewrite
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(['shorter', 'friendlier', 'formal'] as const).map((s) => (
              <DropdownMenuItem
                key={s}
                onSelect={() =>
                  run(async () => {
                    const r = await rewriteDraft(slug, body, s)
                    if (r.ok) setBody(r.data.text)
                    return r
                  })
                }
              >
                Make it {s === 'formal' ? 'more formal' : s}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <label htmlFor={`draft-${draft.id}`} className="sr-only">
        Reply text
      </label>
      <Textarea
        id={`draft-${draft.id}`}
        rows={8}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {draft.error && <p className="text-[12px] text-red-600 dark:text-red-400">{draft.error}</p>}
      <div className="flex flex-wrap gap-2">
        {dirty && (
          <Button
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={() => run(() => saveDraft(slug, draft.id, { body }), 'Saved')}
          >
            Save edits
          </Button>
        )}
        {!isApproved && !dirty && (
          <Button
            size="sm"
            disabled={isPending}
            onClick={() => run(() => setDraftStatus(slug, draft.id, 'approved'), 'Approved')}
          >
            <Check /> Approve
          </Button>
        )}
        {isApproved && !dirty && (
          <Button
            size="sm"
            isLoading={isPending}
            onClick={() =>
              run(async () => {
                const r = await sendDraft(slug, draft.id)
                if (!r.ok && r.code === 'not_configured') toast.message(r.error)
                return r.ok || r.code === 'not_configured' ? { ok: r.ok } : r
              }, 'Reply sent')
            }
          >
            <Send /> Send
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            navigator.clipboard.writeText(body).then(
              () => toast.success('Copied'),
              () => toast.error('Copy failed'),
            )
          }
        >
          <Copy /> Copy
        </Button>
        {isApproved && !dirty && (
          <Button
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() =>
              run(() => sendDraft(slug, draft.id, { sentElsewhere: true }), 'Marked as sent')
            }
          >
            Mark as sent elsewhere
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={isPending}
          onClick={() => run(() => setDraftStatus(slug, draft.id, 'rejected'), 'Draft discarded')}
        >
          <X /> Discard
        </Button>
      </div>
    </div>
  )
}
