import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { assertPublicSupabaseEnv } from '@/lib/env'
import type { Database } from './database.types'

/**
 * Supabase client bound to the signed-in user's session. RLS applies to every query.
 * Use this for all tenant data access in Server Components, Server Actions and Route Handlers.
 */
export async function createClient() {
  const { url, key } = assertPublicSupabaseEnv()
  const cookieStore = await cookies()

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {}
      },
    },
  })
}
