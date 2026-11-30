import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import type { Database } from '@/lib/supabase/database.types'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
const secretKey = process.env.SUPABASE_SECRET_KEY ?? ''

async function isReachable(): Promise<boolean> {
  if (!url || !publishableKey || !secretKey) return false
  try {
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      signal: AbortSignal.timeout(2000),
    })
    return res.ok
  } catch {
    return false
  }
}

export const hasDatabase = await isReachable()

export type Client = SupabaseClient<Database>

export function admin(): Client {
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export interface TestUser {
  id: string
  email: string
  client: Client
}

export async function createUser(name: string): Promise<TestUser> {
  const email = `${name}-${randomUUID().slice(0, 8)}@test.mailpilot.local`
  const password = `pw-${randomUUID()}`
  const { data, error } = await admin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  })
  if (error || !data.user) throw error ?? new Error('createUser failed')
  const client = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error: signInError } = await client.auth.signInWithPassword({ email, password })
  if (signInError) throw signInError
  return { id: data.user.id, email, client }
}

export async function createWorkspace(user: TestUser, name: string) {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${randomUUID().slice(0, 6)}`
  const { data, error } = await user.client.rpc('create_workspace', { p_name: name, p_slug: slug })
  if (error) throw error
  return data
}

export async function deleteUsers(users: TestUser[]): Promise<void> {
  const db = admin()
  for (const u of users) {
    const { error: wsError } = await db.from('workspaces').delete().eq('owner_id', u.id)
    if (wsError) throw wsError
    const { error: userError } = await db.auth.admin.deleteUser(u.id)
    if (userError) throw userError
  }
}

export function anon(): Client {
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function setPlan(workspaceId: string, plan: 'free' | 'pro' | 'business') {
  const { error } = await admin().from('workspaces').update({ plan }).eq('id', workspaceId)
  if (error) throw error
}
