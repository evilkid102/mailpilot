import type { Database } from './database.types'

type Tables = Database['public']['Tables']
type Enums = Database['public']['Enums']

export type Workspace = Tables['workspaces']['Row']
export type PlanLimits = Tables['plan_limits']['Row']
export type Email = Tables['emails']['Row']
export type Attachment = Tables['attachments']['Row']
export type Category = Tables['categories']['Row']
export type Department = Tables['departments']['Row']
export type Mailbox = Tables['mailboxes']['Row']
export type Rule = Tables['rules']['Row']
export type Execution = Tables['executions']['Row']
export type ExecutionStep = Tables['execution_steps']['Row']
export type Task = Tables['tasks']['Row']
export type ReplyDraft = Tables['reply_drafts']['Row']

export type PlanTier = Enums['plan_tier']
export type MemberRole = Enums['member_role']
export type EmailStatus = Enums['email_status']
export type ExecutionStatus = Enums['execution_status']
export type Urgency = Enums['urgency']
export type Sentiment = Enums['sentiment']

export const MEMBER_ROLES: readonly MemberRole[] = ['owner', 'admin', 'member']
