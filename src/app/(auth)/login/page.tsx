import type { Metadata } from 'next'
import { features } from '@/lib/env'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Sign in' }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; reset?: string }>
}) {
  const params = await searchParams
  const notice =
    params.error === 'link_expired'
      ? 'That link has expired or was already used. Request a new one.'
      : params.reset === 'done'
        ? 'Your password was updated. Sign in with your new password.'
        : null
  return <LoginForm next={params.next} notice={notice} isDemoAvailable={features.demo} />
}
