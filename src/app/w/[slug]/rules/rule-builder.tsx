'use client'

import { ArrowDown, FlaskConical, Plus, Trash2, Zap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/menu'
import { Segmented, Switch } from '@/components/ui/misc'
import {
  ACTION_LABELS,
  CONDITION_FIELDS,
  OPERATOR_LABELS,
  type ActionType,
  type ConditionField,
} from '@/lib/engine/rules'
import { saveRule, testRule } from './actions'

type Opt = { value: string; label: string }

export interface BuilderData {
  categories: Opt[]
  departments: Opt[]
  members: Opt[]
  destinations: Array<Opt & { kind: 'slack' | 'webhook' }>
  mailboxes: Opt[]
  recentEmails: Opt[]
  canAutoSend: boolean
  canIntegrate: boolean
}

interface ConditionRow {
  field: ConditionField
  operator: string
  value: string
}
type ActionRow = { type: ActionType } & Record<string, string | number | undefined>

export interface RuleDraft {
  id: string | null
  name: string
  isEnabled: boolean
  priority: number
  match: 'all' | 'any'
  conditions: ConditionRow[]
  actions: ActionRow[]
  stopProcessing: boolean
  allowAutoSend: boolean
}

const FIXED_VALUES: Partial<Record<ConditionField, Opt[]>> = {
  urgency: ['low', 'normal', 'high'].map((v) => ({ value: v, label: v })),
  sentiment: ['positive', 'neutral', 'negative'].map((v) => ({ value: v, label: v })),
  has_attachment: [
    { value: 'true', label: 'yes' },
    { value: 'false', label: 'no' },
  ],
  attachment_kind: ['pdf', 'spreadsheet', 'image', 'text', 'other'].map((v) => ({
    value: v,
    label: v,
  })),
}

function defaultsFor(type: ActionType, data: BuilderData): ActionRow {
  switch (type) {
    case 'route':
      return { type, department: data.departments[0]?.value ?? '' }
    case 'assign':
      return { type, user: data.members[0]?.value ?? '' }
    case 'set_urgency':
      return { type, urgency: 'high' }
    case 'tag':
      return { type, tag: '' }
    case 'notify':
      return { type, destination: data.destinations[0]?.value ?? '', message: '' }
    case 'webhook':
      return { type, destination: data.destinations.find((d) => d.kind === 'webhook')?.value ?? '' }
    case 'notify_email':
      return { type, to: 'department' }
    case 'create_task':
      return { type, title: 'Follow up: {{subject}}', due_in_days: 2 }
    case 'draft_reply':
      return { type, instructions: '' }
    case 'auto_reply':
      return {
        type,
        template:
          'Hi {{from_name}},\n\nThanks for your email. We’ve received it and will reply within one business day.\n\nKind regards',
      }
    case 'mark_done':
      return { type }
  }
}

export function RuleBuilder({
  slug,
  initial,
  data,
}: {
  slug: string
  initial: RuleDraft
  data: BuilderData
}) {
  const router = useRouter()
  const [rule, setRule] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [testEmail, setTestEmail] = useState(data.recentEmails[0]?.value ?? '')
  const [testResult, setTestResult] = useState<{ matched: boolean; reasons: string[] } | null>(null)
  const [isSaving, startSave] = useTransition()
  const [isTesting, startTest] = useTransition()
  const patch = (p: Partial<RuleDraft>) => setRule((r) => ({ ...r, ...p }))

  const valueOptions = (field: ConditionField): Opt[] | null =>
    field === 'category'
      ? data.categories
      : field === 'mailbox'
        ? data.mailboxes
        : (FIXED_VALUES[field] ?? null)

  const serialise = () => ({
    ...rule,
    actions: rule.actions.map((a) =>
      a.type === 'create_task' ? { ...a, due_in_days: Number(a.due_in_days ?? 0) } : a,
    ),
  })

  function save() {
    setError(null)
    startSave(async () => {
      const r = await saveRule(slug, rule.id, serialise())
      if (!r.ok)
        return void setError(
          r.fieldErrors ? `${r.error} ${Object.values(r.fieldErrors)[0] ?? ''}` : r.error,
        )
      toast.success(rule.id ? 'Rule saved' : 'Rule created')
      router.push(`/w/${slug}/rules`)
      router.refresh()
    })
  }

  const actionTypes = (Object.keys(ACTION_LABELS) as ActionType[]).map((t) => ({
    value: t,
    label:
      ACTION_LABELS[t] +
      ((t === 'notify' || t === 'webhook') && !data.canIntegrate
        ? ' (Pro)'
        : t === 'auto_reply' && !data.canAutoSend
          ? ' (Business)'
          : ''),
  }))

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <FormError message={error} />
        <Card className="grid gap-4 p-5 sm:grid-cols-[1fr_120px]">
          <Field label="Rule name" htmlFor="r-name">
            <Input
              id="r-name"
              value={rule.name}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder="Invoices to Accounts Payable"
            />
          </Field>
          <Field label="Priority" htmlFor="r-priority" hint="Lower runs first">
            <Input
              id="r-priority"
              type="number"
              min={0}
              max={10000}
              value={rule.priority}
              onChange={(e) => patch({ priority: Number(e.target.value) })}
            />
          </Field>
        </Card>

        <Section step="1" title="When an email arrives" icon={<Zap className="size-4" />}>
          <p className="text-muted-foreground text-[13px]">
            Rules run after the email is read and classified, in priority order.
          </p>
        </Section>

        <Section
          step="2"
          title="If"
          aside={
            <Segmented
              aria-label="Match"
              value={rule.match}
              onChange={(v) => patch({ match: v as 'all' | 'any' })}
              options={[
                { value: 'all', label: 'All match' },
                { value: 'any', label: 'Any matches' },
              ]}
            />
          }
        >
          <AnimatePresence initial={false}>
            {rule.conditions.map((c, i) => {
              const values = valueOptions(c.field)
              const update = (p: Partial<ConditionRow>) =>
                patch({ conditions: rule.conditions.map((x, j) => (j === i ? { ...x, ...p } : x)) })
              return (
                <motion.div
                  key={i}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="grid gap-2 sm:grid-cols-[150px_150px_1fr_auto]"
                >
                  <Select
                    aria-label="Field"
                    value={c.field}
                    onValueChange={(f) =>
                      update({
                        field: f as ConditionField,
                        operator: CONDITION_FIELDS[f as ConditionField].operators[0],
                        value: '',
                      })
                    }
                    options={(Object.keys(CONDITION_FIELDS) as ConditionField[]).map((f) => ({
                      value: f,
                      label: CONDITION_FIELDS[f].label,
                    }))}
                  />
                  <Select
                    aria-label="Operator"
                    value={c.operator}
                    onValueChange={(o) => update({ operator: o })}
                    options={CONDITION_FIELDS[c.field].operators.map((o) => ({
                      value: o,
                      label: OPERATOR_LABELS[o]!,
                    }))}
                  />
                  {values ? (
                    <Select
                      aria-label="Value"
                      value={c.value}
                      placeholder="Choose…"
                      onValueChange={(v) => update({ value: v })}
                      options={values}
                    />
                  ) : (
                    <Input
                      aria-label="Value"
                      value={c.value}
                      onChange={(e) => update({ value: e.target.value })}
                      placeholder={c.field === 'from' ? '@supplier.com' : 'text'}
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove condition"
                    onClick={() => patch({ conditions: rule.conditions.filter((_, j) => j !== i) })}
                  >
                    <Trash2 />
                  </Button>
                </motion.div>
              )
            })}
          </AnimatePresence>
          {rule.conditions.length === 0 && (
            <p className="text-muted-foreground text-[13px]">
              No conditions: this rule applies to every email.
            </p>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              patch({
                conditions: [
                  ...rule.conditions,
                  { field: 'category', operator: 'is', value: data.categories[0]?.value ?? '' },
                ],
              })
            }
          >
            <Plus /> Add condition
          </Button>
        </Section>

        <Section step="3" title="Then">
          <AnimatePresence initial={false}>
            {rule.actions.map((a, i) => {
              const update = (p: Record<string, string | number>) =>
                patch({
                  actions: rule.actions.map((x, j) =>
                    j === i ? ({ ...x, ...p } as ActionRow) : x,
                  ),
                })
              return (
                <motion.div
                  key={i}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="border-border bg-surface-muted/40 space-y-2 rounded-lg border p-3"
                >
                  <div className="flex gap-2">
                    <span className="bg-accent-soft text-accent flex size-8 shrink-0 items-center justify-center rounded-md text-[12px] font-semibold">
                      {i + 1}
                    </span>
                    <Select
                      aria-label="Action"
                      className="flex-1"
                      value={a.type}
                      onValueChange={(t) =>
                        patch({
                          actions: rule.actions.map((x, j) =>
                            j === i ? defaultsFor(t as ActionType, data) : x,
                          ),
                        })
                      }
                      options={actionTypes}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove action"
                      onClick={() => patch({ actions: rule.actions.filter((_, j) => j !== i) })}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <ActionParams action={a} data={data} update={update} />
                </motion.div>
              )
            })}
          </AnimatePresence>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => patch({ actions: [...rule.actions, defaultsFor('route', data)] })}
          >
            <Plus /> Add action
          </Button>
        </Section>

        <Card className="space-y-3 p-5">
          <label className="flex items-center gap-3 text-[13px]">
            <Switch
              checked={rule.isEnabled}
              onCheckedChange={(v) => patch({ isEnabled: v })}
              aria-label="Enabled"
            />{' '}
            Enabled
          </label>
          <label className="flex items-center gap-3 text-[13px]">
            <Switch
              checked={rule.stopProcessing}
              onCheckedChange={(v) => patch({ stopProcessing: v })}
              aria-label="Stop processing"
            />{' '}
            Stop processing later rules when this one matches
          </label>
          <label className="flex items-start gap-3 text-[13px]">
            <Switch
              checked={rule.allowAutoSend}
              disabled={!data.canAutoSend && !rule.allowAutoSend}
              onCheckedChange={(v) => patch({ allowAutoSend: v })}
              aria-label="Allow sending without approval"
            />
            <span>
              Allow this rule to send replies without approval
              <span className="text-muted-foreground block text-[12px]">
                Required for “Send reply automatically”.{' '}
                {data.canAutoSend ? 'Use sparingly: acknowledgements only.' : 'Business plan only.'}
              </span>
            </span>
          </label>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => router.push(`/w/${slug}/rules`)}>
            Cancel
          </Button>
          <Button onClick={save} isLoading={isSaving}>
            {rule.id ? 'Save rule' : 'Create rule'}
          </Button>
        </div>
      </div>

      <Card className="h-fit space-y-3 p-5 lg:sticky lg:top-4">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold">
          <FlaskConical className="size-4" /> Test against an email
        </h2>
        <p className="text-muted-foreground text-[12.5px]">
          Checks the conditions against a recent email. Nothing is executed.
        </p>
        {data.recentEmails.length === 0 ? (
          <p className="text-muted-foreground text-[13px]">No emails yet.</p>
        ) : (
          <>
            <Select
              aria-label="Email to test"
              value={testEmail}
              onValueChange={setTestEmail}
              options={data.recentEmails}
            />
            <Button
              size="sm"
              variant="secondary"
              isLoading={isTesting}
              onClick={() =>
                startTest(async () => {
                  const r = await testRule(slug, serialise(), testEmail)
                  if (!r.ok) return void toast.error(r.error)
                  setTestResult(r.data)
                })
              }
            >
              Run test
            </Button>
          </>
        )}
        {testResult && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className={
              testResult.matched
                ? 'rounded-md bg-emerald-50 p-3 text-[13px] text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200'
                : 'bg-surface-muted rounded-md p-3 text-[13px]'
            }
            role="status"
          >
            <p className="font-medium">{testResult.matched ? 'Would match' : 'Would not match'}</p>
            {testResult.reasons.map((r) => (
              <p key={r} className="text-[12px]">
                ✓ {r}
              </p>
            ))}
          </motion.div>
        )}
      </Card>
    </div>
  )
}

function Section({
  step,
  title,
  icon,
  aside,
  children,
}: {
  step: string
  title: string
  icon?: React.ReactNode
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <>
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <span className="bg-ink-900 flex size-6 items-center justify-center rounded-full text-[11px] font-semibold text-white">
            {step}
          </span>
          <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
            {icon}
            {title}
          </h2>
          <span className="ml-auto">{aside}</span>
        </div>
        {children}
      </Card>
      {step !== '3' && <ArrowDown className="text-border-strong mx-auto size-4" aria-hidden />}
    </>
  )
}

function ActionParams({
  action,
  data,
  update,
}: {
  action: ActionRow
  data: BuilderData
  update: (p: Record<string, string | number>) => void
}) {
  const str = (k: string) => String(action[k] ?? '')
  switch (action.type) {
    case 'route':
      return (
        <Select
          aria-label="Department"
          value={str('department')}
          placeholder="Choose a department"
          onValueChange={(v) => update({ department: v })}
          options={data.departments}
        />
      )
    case 'assign':
      return (
        <Select
          aria-label="Teammate"
          value={str('user')}
          placeholder="Choose a teammate"
          onValueChange={(v) => update({ user: v })}
          options={data.members}
        />
      )
    case 'set_urgency':
      return (
        <Select
          aria-label="Urgency"
          value={str('urgency')}
          onValueChange={(v) => update({ urgency: v })}
          options={FIXED_VALUES.urgency!}
        />
      )
    case 'tag':
      return (
        <Input
          aria-label="Tag"
          value={str('tag')}
          onChange={(e) => update({ tag: e.target.value })}
          placeholder="to-pay"
        />
      )
    case 'notify':
    case 'webhook': {
      const options = data.destinations.filter(
        (d) => action.type === 'notify' || d.kind === 'webhook',
      )
      if (!data.canIntegrate)
        return (
          <p className="text-muted-foreground text-[12.5px]">
            Available on Pro and Business. The action is skipped (and logged) on Free.
          </p>
        )
      if (options.length === 0)
        return (
          <p className="text-muted-foreground text-[12.5px]">
            Add a {action.type === 'webhook' ? 'webhook' : 'Slack or webhook'} destination under
            Integrations first.
          </p>
        )
      return (
        <div className="grid gap-2">
          <Select
            aria-label="Destination"
            value={str('destination')}
            placeholder="Choose a destination"
            onValueChange={(v) => update({ destination: v })}
            options={options}
          />
          {action.type === 'notify' && (
            <Input
              aria-label="Message"
              value={str('message')}
              onChange={(e) => update({ message: e.target.value })}
              placeholder="Optional message prefix"
            />
          )}
        </div>
      )
    }
    case 'notify_email':
      return (
        <Input
          aria-label="Send to"
          value={str('to')}
          onChange={(e) => update({ to: e.target.value })}
          placeholder="department or someone@company.com"
        />
      )
    case 'create_task':
      return (
        <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
          <Input
            aria-label="Task title"
            value={str('title')}
            onChange={(e) => update({ title: e.target.value })}
          />
          <Input
            aria-label="Due in days"
            type="number"
            min={0}
            max={90}
            value={str('due_in_days')}
            onChange={(e) => update({ due_in_days: Number(e.target.value) })}
          />
        </div>
      )
    case 'draft_reply':
      return (
        <Textarea
          aria-label="Instructions for the draft"
          rows={2}
          value={str('instructions')}
          onChange={(e) => update({ instructions: e.target.value })}
          placeholder="e.g. Thank them and ask for their ABN"
        />
      )
    case 'auto_reply':
      return (
        <Textarea
          aria-label="Reply template"
          rows={4}
          value={str('template')}
          onChange={(e) => update({ template: e.target.value })}
        />
      )
    case 'mark_done':
      return null
  }
}
