import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { assertPublicSupabaseEnv, serverSecret } from '@/lib/env'
import type { Database } from './database.types'

/**
 * Service-role client. BYPASSES ROW LEVEL SECURITY.
 *
 * Only import from narrowly-scoped server modules that perform their own authorization:
 * the chat widget API, inbound email webhook, Stripe webhook, platform admin and cron.
 * Never pass its results to the client without filtering to what the caller may see.
 */
export function createAdminClient() {
  const { url } = assertPublicSupabaseEnv()
  return createClient<Database>(url, serverSecret('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
