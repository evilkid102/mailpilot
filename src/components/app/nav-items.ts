import {
  Activity,
  Building2,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Mail,
  MessageSquareReply,
  Plug,
  Settings,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

export type NavCountKey = 'review' | 'drafts' | 'failed' | 'tasks'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  countKey?: NavCountKey
}

export const MAIN_NAV: NavItem[] = [
  { label: 'Overview', path: '', icon: LayoutDashboard },
  { label: 'Inbox', path: '/inbox', icon: Inbox, countKey: 'review' },
  { label: 'Reply drafts', path: '/drafts', icon: MessageSquareReply, countKey: 'drafts' },
  { label: 'Tasks', path: '/tasks', icon: ListChecks, countKey: 'tasks' },
  { label: 'Runs', path: '/runs', icon: Activity, countKey: 'failed' },
]

export const AUTOMATION_NAV: NavItem[] = [
  { label: 'Rules', path: '/rules', icon: Workflow },
  { label: 'Mailboxes', path: '/mailboxes', icon: Mail },
  { label: 'Integrations', path: '/integrations', icon: Plug },
  { label: 'Departments', path: '/departments', icon: Building2 },
]

export const SETTINGS_NAV: NavItem[] = [
  { label: 'Team', path: '/team', icon: Users },
  { label: 'Settings', path: '/settings', icon: Settings },
]

export const SEGMENT_LABELS: Record<string, string> = {
  inbox: 'Inbox',
  drafts: 'Reply drafts',
  tasks: 'Tasks',
  runs: 'Runs',
  rules: 'Rules',
  mailboxes: 'Mailboxes',
  integrations: 'Integrations',
  departments: 'Departments',
  team: 'Team',
  settings: 'Settings',
  billing: 'Billing',
  new: 'New rule',
}
