import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

/**
 * SSRF protection for outbound webhooks: only public http(s) destinations. In development and
 * tests, ALLOW_PRIVATE_WEBHOOKS=true permits localhost so a local receiver can be used.
 */
export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnsafeUrlError'
  }
}

export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip)
  if (v === 4) {
    const [a, b] = ip.split('.').map(Number) as [number, number]
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    )
  }
  if (v === 6) {
    const lower = ip.toLowerCase()
    if (lower.startsWith('::ffff:')) return isPrivateAddress(lower.slice(7))
    return (
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('ff')
    )
  }
  return false
}

export interface UrlGuardOptions {
  allowPrivate: boolean
  resolve?: (host: string) => Promise<string[]>
}

const defaultResolve = async (host: string) =>
  (await lookup(host, { all: true, verbatim: true })).map((r) => r.address)

export async function assertSafeWebhookUrl(raw: string, opts: UrlGuardOptions): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new UnsafeUrlError('Enter a full URL, starting with https://')
  }
  if (url.username || url.password) throw new UnsafeUrlError('Remove credentials from the URL.')
  if (url.protocol !== 'https:' && !(opts.allowPrivate && url.protocol === 'http:'))
    throw new UnsafeUrlError('Webhook URLs must use https://')
  if (opts.allowPrivate) return url

  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal'))
    throw new UnsafeUrlError('Webhook URLs must point to a public address.')
  const addresses = isIP(host)
    ? [host]
    : await (opts.resolve ?? defaultResolve)(host).catch(() => [])
  if (addresses.length === 0) throw new UnsafeUrlError('That hostname could not be resolved.')
  if (addresses.some(isPrivateAddress))
    throw new UnsafeUrlError('Webhook URLs must point to a public address.')
  return url
}

export function allowPrivateWebhooks(): boolean {
  return process.env.ALLOW_PRIVATE_WEBHOOKS === 'true' && process.env.NODE_ENV !== 'production'
}
