import { optionalEnv } from '@/lib/shared'
import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: NextRequest) {
  const secret = optionalEnv('CRON_SECRET')
  const demoEmail = optionalEnv('DEMO_USER_EMAIL')
  if (!secret || !demoEmail) return NextResponse.json({ error: 'Not configured' }, { status: 501 })
  if (!isAuthorised(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const db = createAdminClient()
  const { data: owner } = await db
    .from('profiles')
    .select('id')
    .eq('email', demoEmail.toLowerCase())
    .maybeSingle()
  if (!owner)
    return NextResponse.json(
      { error: 'Demo user not found. See docs/deployment.md → Demo workspace.' },
      { status: 404 },
    )

  const { data: demo } = await db.from('workspaces').select('id').eq('slug', 'demo').maybeSingle()
  const { data: agents } = demo
    ? await db
        .from('memberships')
        .select('user_id')
        .eq('workspace_id', demo.id)
        .eq('role', 'member')
    : { data: [] }

  const { error } = await db.rpc('seed_demo_workspace', {
    p_owner: owner.id,
    p_members: (agents ?? []).map((a) => a.user_id),
  })
  if (error) {
    console.error('[cron.reset-demo]', error.code)
    return NextResponse.json({ error: 'Reset failed' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, resetAt: new Date().toISOString() })
}

function isAuthorised(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header ?? '')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
