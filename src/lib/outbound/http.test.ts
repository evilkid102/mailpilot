// @vitest-environment node
import { describe, expect, test, vi } from 'vitest'
import { decryptSecret, encryptSecret, parseEncryptionKey } from '@/lib/crypto'
import { classifyStatus, maskUrl, postJson, signBody, verifySignature } from './http'
import { assertSafeWebhookUrl, isPrivateAddress } from './url-guard'

describe('outbound delivery', () => {
  test('signs bodies so receivers can verify them, and rejects tampering', () => {
    const header = signBody('s3cret', '{"a":1}', 1_800_000_000)
    expect(verifySignature('s3cret', '{"a":1}', header, 1_800_000_010)).toBe(true)
    expect(verifySignature('s3cret', '{"a":2}', header, 1_800_000_010)).toBe(false)
    expect(verifySignature('s3cret', '{"a":1}', header, 1_800_009_999)).toBe(false)
  })

  test('sends an idempotency key, never follows redirects, and classifies failures', async () => {
    process.env.ALLOW_PRIVATE_WEBHOOKS = 'true'
    const fetchImpl = vi.fn(async () => new Response(null, { status: 503 }))
    const outcome = await postJson(
      'http://127.0.0.1:9/hook',
      { x: 1 },
      { idempotencyKey: 'run-1', secret: 'k', fetchImpl: fetchImpl as unknown as typeof fetch },
    )
    expect(outcome).toEqual({
      ok: false,
      status: 503,
      retryable: true,
      error: 'Receiver responded with HTTP 503.',
    })
    const [, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit]
    expect((init.headers as Record<string, string>)['Idempotency-Key']).toBe('run-1')
    expect(init.redirect).toBe('manual')
    expect(classifyStatus(404)).toMatchObject({ retryable: false })
    delete process.env.ALLOW_PRIVATE_WEBHOOKS
  })

  test('blocks private and metadata addresses (SSRF)', async () => {
    const opts = { allowPrivate: false, resolve: async () => ['10.0.0.8'] }
    await expect(assertSafeWebhookUrl('https://crm.example.com/hook', opts)).rejects.toThrow(
      /public/,
    )
    await expect(
      assertSafeWebhookUrl('https://169.254.169.254/', { allowPrivate: false }),
    ).rejects.toThrow(/public/)
    expect(isPrivateAddress('192.168.0.1')).toBe(true)
  })

  test('destination URLs are encrypted at rest and masked for display', () => {
    const key = parseEncryptionKey('c'.repeat(64))!
    const url = 'https://hooks.slack.com/services/T000/B000/abcdefWXYZ'
    const sealed = encryptSecret(url, key)
    expect(sealed).not.toContain('slack')
    expect(decryptSecret(sealed, key)).toBe(url)
    expect(maskUrl(url)).toBe('hooks.slack.com/…/WXYZ')
  })
})
