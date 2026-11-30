import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { getAi } from '@/lib/ai'
import { sendEmail } from '@/lib/email/sender'
import { runWorker } from '@/lib/engine/worker'
import { publicEnv } from '@/lib/env'
import { optionalEnv } from '@/lib/shared'
import { createAdminClient } from '@/lib/supabase/admin'

export const maxDuration = 60

export async function GET(request: NextRequest) {
  const secret = optionalEnv('CRON_SECRET')
  if (!secret) return NextResponse.json({ error: 'Not configured' }, { status: 501 })
  if (!isAuthorised(request.headers.get('authorization'), secret))
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const summary = await runWorker({
      db: createAdminClient(),
      ai: getAi(),
      sendEmail,
      appUrl: publicEnv.appUrl,
    })
    return NextResponse.json({ ok: true, ...summary, ranAt: new Date().toISOString() })
  } catch (err) {
    console.error('[cron.process]', err instanceof Error ? err.message : 'unknown error')
    return NextResponse.json({ error: 'Worker failed' }, { status: 500 })
  }
}

function isAuthorised(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header ?? '')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
