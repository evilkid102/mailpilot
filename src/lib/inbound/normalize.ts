import { createHash } from 'node:crypto'

export interface NormalizedEmail {
  messageId: string
  threadKey: string | null
  fromAddress: string
  fromName: string
  to: string[]
  subject: string
  bodyText: string
  receivedAt: string
  attachments: InboundAttachment[]
}

export interface InboundAttachment {
  fileName: string
  mimeType: string
  bytes: Uint8Array
}

export type InboundFormat = 'generic' | 'postmark' | 'mailgun' | 'sendgrid'

export const MAX_ATTACHMENTS = 10
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
const MAX_BODY_CHARS = 100_000
const BLOCKED_EXTENSIONS = /\.(exe|bat|cmd|com|scr|js|vbs|msi|ps1|jar|dll|sh)$/i

export class InboundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InboundError'
  }
}

export function parseAddress(raw: string | null | undefined): { address: string; name: string } {
  const value = (raw ?? '').trim()
  const angle = /^(.*)<([^>]+)>\s*$/.exec(value)
  const address = (angle ? angle[2]! : value).trim().toLowerCase()
  const name = angle ? angle[1]!.trim().replace(/^"|"$/g, '').trim() : ''
  return { address, name }
}

export function parseAddressList(raw: string | null | undefined): string[] {
  return (raw ?? '')
    .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((part) => parseAddress(part).address)
    .filter((a) => /^[^@\s]+@[^@\s]+$/.test(a))
}

/** Plain text from HTML when a provider only sends HTML. Not a sanitiser: output is never rendered as HTML. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim()
}

function headerValue(headers: string, name: string): string | null {
  const match = new RegExp(`^${name}:\\s*(.+(?:\\r?\\n[ \\t].+)*)`, 'im').exec(headers)
  return match ? match[1]!.replace(/\r?\n[ \t]+/g, ' ').trim() : null
}

function toIso(date: string | null | undefined): string {
  const t = date ? Date.parse(date) : NaN
  return Number.isFinite(t) ? new Date(t).toISOString() : new Date().toISOString()
}

/** Providers sometimes omit Message-ID; derive a stable one so redelivery stays idempotent. */
function fallbackMessageId(e: Omit<NormalizedEmail, 'messageId'>): string {
  const hash = createHash('sha256')
    .update(
      [e.fromAddress, e.subject, e.receivedAt.slice(0, 16), e.bodyText.slice(0, 2000)].join('\n'),
    )
    .digest('hex')
  return `<derived-${hash.slice(0, 32)}@mailpilot>`
}

function finish(
  partial: Omit<NormalizedEmail, 'messageId'> & { messageId: string | null },
): NormalizedEmail {
  const fromAddress = partial.fromAddress.trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+$/.test(fromAddress))
    throw new InboundError('The message has no valid sender address.')
  const attachments = partial.attachments
    .filter((a) => !BLOCKED_EXTENSIONS.test(a.fileName) && a.bytes.byteLength > 0)
    .slice(0, MAX_ATTACHMENTS)
  if (attachments.some((a) => a.bytes.byteLength > MAX_ATTACHMENT_BYTES))
    throw new InboundError('An attachment is larger than 10 MB.')
  const base = {
    ...partial,
    fromAddress,
    fromName: partial.fromName.slice(0, 200),
    subject: partial.subject.slice(0, 1000),
    bodyText: partial.bodyText.slice(0, MAX_BODY_CHARS),
    attachments,
  }
  const messageId = (partial.messageId ?? '').trim().slice(0, 500) || fallbackMessageId(base)
  return { ...base, messageId }
}

function b64(content: string): Uint8Array {
  return new Uint8Array(Buffer.from(content, 'base64'))
}

interface PostmarkPayload {
  MessageID?: string
  FromFull?: { Email?: string; Name?: string }
  From?: string
  FromName?: string
  ToFull?: { Email?: string }[]
  To?: string
  Subject?: string
  TextBody?: string
  StrippedTextReply?: string
  HtmlBody?: string
  Date?: string
  Headers?: { Name: string; Value: string }[]
  Attachments?: { Name?: string; Content?: string; ContentType?: string }[]
}

export function fromPostmark(p: PostmarkPayload): NormalizedEmail {
  const header = (name: string) =>
    p.Headers?.find((h) => h.Name.toLowerCase() === name.toLowerCase())?.Value ?? null
  return finish({
    messageId: header('Message-ID') ?? (p.MessageID ? `<${p.MessageID}@postmark>` : null),
    threadKey: header('In-Reply-To') ?? header('References')?.split(/\s+/)[0] ?? null,
    fromAddress: p.FromFull?.Email ?? parseAddress(p.From).address,
    fromName: p.FromFull?.Name ?? p.FromName ?? parseAddress(p.From).name,
    to:
      p.ToFull?.map((t) => (t.Email ?? '').toLowerCase()).filter(Boolean) ?? parseAddressList(p.To),
    subject: p.Subject ?? '',
    bodyText: p.TextBody || (p.HtmlBody ? htmlToText(p.HtmlBody) : ''),
    receivedAt: toIso(p.Date),
    attachments: (p.Attachments ?? []).map((a) => ({
      fileName: a.Name ?? 'attachment',
      mimeType: a.ContentType ?? 'application/octet-stream',
      bytes: b64(a.Content ?? ''),
    })),
  })
}

async function fileToAttachment(file: File): Promise<InboundAttachment> {
  return {
    fileName: file.name || 'attachment',
    mimeType: file.type || 'application/octet-stream',
    bytes: new Uint8Array(await file.arrayBuffer()),
  }
}

function formFiles(form: FormData, predicate: (key: string) => boolean): File[] {
  const files: File[] = []
  form.forEach((value, key) => {
    if (predicate(key) && value instanceof File) files.push(value)
  })
  return files
}

export async function fromMailgun(form: FormData): Promise<NormalizedEmail> {
  const get = (k: string) => (typeof form.get(k) === 'string' ? (form.get(k) as string) : null)
  const from = parseAddress(get('from') ?? get('sender'))
  const files = formFiles(form, (k) => /^attachment-\d+$/.test(k))
  return finish({
    messageId: get('Message-Id'),
    threadKey: get('In-Reply-To'),
    fromAddress: from.address,
    fromName: from.name,
    to: parseAddressList(get('To') ?? get('recipient')),
    subject: get('subject') ?? '',
    bodyText: get('body-plain') ?? get('stripped-text') ?? htmlToText(get('body-html') ?? ''),
    receivedAt: toIso(get('Date')),
    attachments: await Promise.all(files.map(fileToAttachment)),
  })
}

export async function fromSendgrid(form: FormData): Promise<NormalizedEmail> {
  const get = (k: string) => (typeof form.get(k) === 'string' ? (form.get(k) as string) : null)
  const headers = get('headers') ?? ''
  const from = parseAddress(get('from'))
  const files = formFiles(form, (k) => /^attachment\d+$/.test(k))
  return finish({
    messageId: headerValue(headers, 'Message-ID'),
    threadKey: headerValue(headers, 'In-Reply-To'),
    fromAddress: from.address,
    fromName: from.name,
    to: parseAddressList(get('to')),
    subject: get('subject') ?? '',
    bodyText: get('text') ?? htmlToText(get('html') ?? ''),
    receivedAt: toIso(headerValue(headers, 'Date')),
    attachments: await Promise.all(files.map(fileToAttachment)),
  })
}

export interface GenericPayload {
  message_id?: string
  in_reply_to?: string
  from: string | { address: string; name?: string }
  to?: string[] | string
  subject?: string
  text?: string
  html?: string
  date?: string
  attachments?: { filename: string; content_type?: string; content_base64: string }[]
}

export function fromGeneric(p: GenericPayload): NormalizedEmail {
  if (!p || (typeof p.from !== 'string' && typeof p.from?.address !== 'string'))
    throw new InboundError('Missing "from".')
  const from =
    typeof p.from === 'string'
      ? parseAddress(p.from)
      : { address: p.from.address.toLowerCase(), name: p.from.name ?? '' }
  return finish({
    messageId: p.message_id ?? null,
    threadKey: p.in_reply_to ?? null,
    fromAddress: from.address,
    fromName: from.name,
    to: Array.isArray(p.to) ? p.to.map((t) => parseAddress(t).address) : parseAddressList(p.to),
    subject: p.subject ?? '',
    bodyText: p.text || (p.html ? htmlToText(p.html) : ''),
    receivedAt: toIso(p.date),
    attachments: (p.attachments ?? []).map((a) => ({
      fileName: a.filename,
      mimeType: a.content_type ?? 'application/octet-stream',
      bytes: b64(a.content_base64),
    })),
  })
}

export async function normalizeRequest(
  request: Request,
  hint: string | null,
): Promise<NormalizedEmail> {
  const type = request.headers.get('content-type') ?? ''
  if (type.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) throw new InboundError('Invalid JSON body.')
    const isPostmark = hint === 'postmark' || (!hint && ('FromFull' in body || 'TextBody' in body))
    return isPostmark
      ? fromPostmark(body as PostmarkPayload)
      : fromGeneric(body as unknown as GenericPayload)
  }
  if (type.includes('multipart/form-data') || type.includes('application/x-www-form-urlencoded')) {
    const form = await request.formData()
    const isSendgrid = hint === 'sendgrid' || (!hint && form.has('headers') && form.has('envelope'))
    return isSendgrid ? fromSendgrid(form) : fromMailgun(form)
  }
  throw new InboundError('Unsupported content type. Send JSON or multipart form data.')
}

export function attachmentKind(
  a: Pick<InboundAttachment, 'fileName' | 'bytes'>,
): 'pdf' | 'spreadsheet' | 'image' | 'text' | 'other' {
  const b = a.bytes
  const starts = (sig: number[]) => sig.every((x, i) => b[i] === x)
  if (starts([0x25, 0x50, 0x44, 0x46])) return 'pdf'
  if (starts([0x50, 0x4b, 0x03, 0x04]) && /\.xlsx$/i.test(a.fileName)) return 'spreadsheet'
  if (/\.csv$/i.test(a.fileName)) return 'spreadsheet'
  if (starts([0x89, 0x50, 0x4e, 0x47]) || starts([0xff, 0xd8, 0xff]) || starts([0x47, 0x49, 0x46]))
    return 'image'
  if (/\.(txt|md|eml)$/i.test(a.fileName)) return 'text'
  return 'other'
}
