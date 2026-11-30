import 'server-only'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const overviewSchema = z.object({
  emails: z.number(),
  auto_categorised: z.number(),
  routed: z.number(),
  needs_review: z.number(),
  failed_runs: z.number(),
  runs_finished: z.number(),
  runs_succeeded: z.number(),
  avg_processing_ms: z.number().nullable(),
  pending_drafts: z.number(),
  open_tasks: z.number(),
})
export type Overview = z.infer<typeof overviewSchema>

const breakdownSchema = z.object({
  categories: z.array(z.object({ name: z.string(), color: z.string(), count: z.number() })),
  departments: z.array(z.object({ name: z.string(), count: z.number(), open: z.number() })),
})

export async function getOverview(workspaceId: string, days: number) {
  const supabase = await createClient()
  const [overview, daily, breakdown] = await Promise.all([
    supabase.rpc('mp_overview', { ws: workspaceId, p_days: days }),
    supabase.rpc('mp_daily', { ws: workspaceId, p_days: Math.min(days, 90) }),
    supabase.rpc('mp_breakdown', { ws: workspaceId, p_days: days }),
  ])
  for (const r of [overview, daily, breakdown]) if (r.error) throw r.error
  return {
    overview: overviewSchema.parse(overview.data),
    daily: (daily.data ?? []).map((d) => ({
      day: d.day,
      received: Number(d.received),
      automated: Number(d.automated),
      failed: Number(d.failed),
    })),
    breakdown: breakdownSchema.parse(breakdown.data),
  }
}

export function successRate(o: Pick<Overview, 'runs_finished' | 'runs_succeeded'>): number | null {
  return o.runs_finished > 0 ? (o.runs_succeeded / o.runs_finished) * 100 : null
}
