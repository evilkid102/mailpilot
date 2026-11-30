import 'server-only'
import type { WorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import type { BuilderData } from '@/app/w/[slug]/rules/rule-builder'

/** Everything the rule builder needs to offer valid choices (all scoped by RLS). */
export async function getBuilderData(ctx: WorkspaceContext): Promise<BuilderData> {
  const supabase = await createClient()
  const ws = ctx.workspace.id
  const [categories, departments, members, destinations, mailboxes, emails] = await Promise.all([
    supabase
      .from('categories')
      .select('key, name')
      .eq('workspace_id', ws)
      .eq('is_archived', false)
      .order('name'),
    supabase.from('departments').select('id, name').eq('workspace_id', ws).order('name'),
    supabase
      .from('memberships')
      .select('user_id, profiles(full_name, email)')
      .eq('workspace_id', ws),
    supabase.from('destinations').select('id, name, kind').eq('workspace_id', ws).order('name'),
    supabase.from('mailboxes').select('id, name').eq('workspace_id', ws).order('name'),
    supabase
      .from('emails')
      .select('id, subject, from_address')
      .eq('workspace_id', ws)
      .order('received_at', { ascending: false })
      .limit(20),
  ])
  return {
    categories: (categories.data ?? []).map((c) => ({ value: c.key, label: c.name })),
    departments: (departments.data ?? []).map((d) => ({ value: d.id, label: d.name })),
    members: (members.data ?? []).map((m) => ({
      value: m.user_id,
      label: m.profiles?.full_name || m.profiles?.email || 'Member',
    })),
    destinations: (destinations.data ?? []).map((d) => ({
      value: d.id,
      label: `${d.name} (${d.kind === 'slack' ? 'Slack' : 'webhook'})`,
      kind: d.kind,
    })),
    mailboxes: (mailboxes.data ?? []).map((m) => ({ value: m.id, label: m.name })),
    recentEmails: (emails.data ?? []).map((e) => ({
      value: e.id,
      label: `${e.subject || '(no subject)'} · ${e.from_address}`.slice(0, 80),
    })),
    canAutoSend: ctx.limits.has_auto_send,
    canIntegrate: ctx.limits.has_outbound_integrations,
  }
}
