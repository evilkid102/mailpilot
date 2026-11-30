import { NextResponse, type NextRequest } from 'next/server'
import { ingestEmail } from '@/lib/inbound/ingest'
import { InboundError, normalizeRequest } from '@/lib/inbound/normalize'
import { ipFromRequest, limiters } from '@/lib/rate-limit'
import { createAdminClient } from '@/lib/supabase/admin'

const MAX_BODY_BYTES = 30 * 1024 * 1024

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params
  if (!/^[a-f0-9]{48}$/.test(token))
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!limiters.inbound.check(`inbound:${token.slice(0, 12)}:${ipFromRequest(request)}`).allowed)
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > MAX_BODY_BYTES)
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 })

  const db = createAdminClient()
  const { data: mailboxId } = await db.rpc('mailbox_for_token', { p_token: token })
  if (!mailboxId) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  try {
    const email = await normalizeRequest(request, request.nextUrl.searchParams.get('format'))
    const result = await ingestEmail(db, mailboxId, email)
    return NextResponse.json(
      { ok: true, ...result },
      { status: result.status === 'queued' ? 202 : 200 },
    )
  } catch (err) {
    if (err instanceof InboundError)
      return NextResponse.json({ error: err.message }, { status: 422 })
    console.error('[inbound]', err instanceof Error ? err.message : 'unknown error')
    return NextResponse.json({ error: 'Could not accept the message' }, { status: 500 })
  }
}
