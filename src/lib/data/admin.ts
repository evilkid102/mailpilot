import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

const DAY_MS = 86_400_000
const MAX_WORKSPACES = 200

/**
 * Platform-wide overview for the admin console. Uses the service-role client, so callers MUST have
 * verified the platform-admin flag first (requirePlatformAdmin).
 */
export async function loadAdminOverview() {
  const db = createAdminClient()
  const started = Date.now()
  const [workspaces, users, emails, activity, subs] = await Promise.all([
    db
      .from('workspaces')
      .select(
        'id, name, slug, plan, status, is_demo, created_at, memberships(count), mailboxes(count)',
      )
      .order('created_at', { ascending: false })
      .limit(MAX_WORKSPACES),
    db.from('profiles').select('id', { count: 'exact', head: true }),
    db
      .from('emails')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', new Date(started - 30 * DAY_MS).toISOString()),
    db
      .from('activity_log')
      .select('id, action, created_at, workspaces(name)')
      .order('created_at', { ascending: false })
      .limit(25),
    db.from('subscriptions').select('status'),
  ])
  return {
    dbLatencyMs: Date.now() - started,
    isDbHealthy: !workspaces.error && !users.error,
    workspaces: workspaces.data ?? [],
    userCount: users.count ?? 0,
    emails30d: emails.count ?? 0,
    activity: activity.data ?? [],
    payingCount: (subs.data ?? []).filter((s) => s.status === 'active' || s.status === 'trialing')
      .length,
  }
}
