import type { MemberRole } from '@/lib/supabase/types'

/**
 * Role → capability matrix. Mirrors the RLS policies so the UI can hide what a role can't do and
 * server actions fail early with a clear message. RLS and the RPCs remain the enforcement layer.
 */
const CAPABILITIES = {
  'workspace.settings': ['owner', 'admin'],
  'workspace.delete': ['owner'],
  'team.manage': ['owner', 'admin'],
  'billing.manage': ['owner'],
  'automation.manage': ['owner', 'admin'],
  'mailboxes.manage': ['owner', 'admin'],
  'integrations.manage': ['owner', 'admin'],
  'records.delete': ['owner', 'admin'],
} as const satisfies Record<string, readonly MemberRole[]>

export type Capability = keyof typeof CAPABILITIES

export function can(role: MemberRole, capability: Capability): boolean {
  return (CAPABILITIES[capability] as readonly MemberRole[]).includes(role)
}

const DEMO_BLOCKED: readonly Capability[] = [
  'workspace.delete',
  'workspace.settings',
  'team.manage',
  'billing.manage',
  'mailboxes.manage',
  'integrations.manage',
]

export function isBlockedInDemo(capability: Capability): boolean {
  return DEMO_BLOCKED.includes(capability)
}
