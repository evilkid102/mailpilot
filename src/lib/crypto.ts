import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_BYTES = 12
const VERSION = 'v1'

export function parseEncryptionKey(raw: string | undefined): Buffer | null {
  if (!raw) return null
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64')
  if (key.length !== 32)
    throw new Error('CONNECTIONS_ENCRYPTION_KEY must be 32 bytes (64 hex characters or base64).')
  return key
}

export function requireEncryptionKey(): Buffer {
  const key = parseEncryptionKey(process.env.CONNECTIONS_ENCRYPTION_KEY || undefined)
  if (!key)
    throw new Error(
      'CONNECTIONS_ENCRYPTION_KEY is not set. Generate one with `openssl rand -hex 32` (see .env.example).',
    )
  return key
}

export function encryptSecret(plaintext: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const parts = [iv, cipher.getAuthTag(), ciphertext].map((p) => p.toString('base64url'))
  return [VERSION, ...parts].join('.')
}

export function decryptSecret(payload: string, key: Buffer): string {
  const [version, iv, tag, ciphertext] = payload.split('.')
  if (version !== VERSION || !iv || !tag || !ciphertext)
    throw new Error('Unrecognised secret format.')
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64url'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  const plain = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64url')),
    decipher.final(),
  ])
  return plain.toString('utf8')
}

export function generateSigningSecret(): string {
  return `whsec_${randomBytes(24).toString('base64url')}`
}
