import 'server-only'
import { optionalEnv } from '@/lib/shared'
import { createAnthropicAi } from './anthropic'
import { createDemoAi } from './demo'
import type { MailAi } from './types'

export * from './types'

export function getAi(): MailAi {
  const key = optionalEnv('ANTHROPIC_API_KEY')
  return key ? createAnthropicAi(key) : createDemoAi()
}
