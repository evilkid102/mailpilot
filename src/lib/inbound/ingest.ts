import 'server-only'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '@/lib/supabase/database.types'
import { attachmentKind, type NormalizedEmail } from './normalize'

type Admin = SupabaseClient<Database>

export type IngestResult =
  | { status: 'queued'; emailId: string; executionId: string }
  | { status: 'duplicate' | 'over_limit'; emailId: string }
  | { status: 'paused' }

function safeFileName(name: string): string {
  const clean = name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, '-')
    .slice(-120)
  return clean || 'attachment'
}

/**
 * Stores one inbound message (service role). Attachments go to private storage under the
 * workspace's folder; the database call is idempotent on (mailbox, Message-ID), and files from a
 * duplicate delivery are removed again.
 */
export async function ingestEmail(
  db: Admin,
  mailboxId: string,
  email: NormalizedEmail,
): Promise<IngestResult> {
  const { data: mailbox, error } = await db
    .from('mailboxes')
    .select('id, workspace_id, status')
    .eq('id', mailboxId)
    .single()
  if (error || !mailbox) throw new Error('Mailbox not found.')
  if (mailbox.status === 'paused') return { status: 'paused' }

  const folder = `${mailbox.workspace_id}/${randomUUID()}`
  const stored: {
    file_name: string
    mime_type: string
    size_bytes: number
    kind: string
    storage_path: string
  }[] = []
  for (const a of email.attachments) {
    const path = `${folder}/${safeFileName(a.fileName)}`
    const { error: uploadError } = await db.storage
      .from('email-attachments')
      .upload(path, a.bytes, {
        contentType: a.mimeType || 'application/octet-stream',
        upsert: false,
      })
    if (uploadError) throw new Error(`Could not store attachment ${a.fileName}.`)
    stored.push({
      file_name: a.fileName.slice(0, 255),
      mime_type: a.mimeType.slice(0, 120),
      size_bytes: a.bytes.byteLength,
      kind: attachmentKind(a),
      storage_path: path,
    })
  }

  const { data, error: rpcError } = await db.rpc('ingest_email', {
    p_mailbox: mailboxId,
    p_email: {
      message_id: email.messageId,
      thread_key: email.threadKey,
      from_address: email.fromAddress,
      from_name: email.fromName,
      to: email.to,
      subject: email.subject,
      body_text: email.bodyText,
      received_at: email.receivedAt,
    } as Json,
    p_attachments: stored as unknown as Json,
  })
  if (rpcError) {
    if (stored.length)
      await db.storage.from('email-attachments').remove(stored.map((s) => s.storage_path))
    throw rpcError
  }
  const result = data as { status: string; email_id?: string; execution_id?: string }
  if (result.status !== 'queued' && result.status !== 'over_limit' && stored.length)
    await db.storage.from('email-attachments').remove(stored.map((s) => s.storage_path))

  if (result.status === 'queued')
    return { status: 'queued', emailId: result.email_id!, executionId: result.execution_id! }
  if (result.status === 'paused') return { status: 'paused' }
  return { status: result.status as 'duplicate' | 'over_limit', emailId: result.email_id! }
}
