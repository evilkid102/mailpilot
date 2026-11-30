import type { Metadata } from 'next'
import { safeRedirectPath } from '@/lib/safe-redirect'
import { SignUpForm } from './signup-form'

export const metadata: Metadata = { title: 'Create your account' }

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  return <SignUpForm next={next ? safeRedirectPath(next) : undefined} />
}
