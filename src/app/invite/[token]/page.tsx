import type { Metadata } from 'next'
import Link from 'next/link'
import { Logo } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { getCurrentUser } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import { AcceptInviteButton } from './accept-button'

export const metadata: Metadata = { title: 'Join workspace' }

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const supabase = await createClient()
  const [{ data }, user] = await Promise.all([
    supabase.rpc('get_invitation', { p_token: token }),
    getCurrentUser(),
  ])
  const invite = data?.[0]

  return (
    <div className="bg-background flex min-h-dvh flex-col items-center justify-center px-6">
      <div className="border-border bg-surface shadow-card w-full max-w-sm rounded-xl border p-8 text-center">
        <Logo className="justify-center" />
        {!invite || invite.expired ? (
          <>
            <h1 className="mt-6 text-lg font-semibold">This invitation is no longer valid</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              It may have expired or already been used. Ask your teammate to send a new one.
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-6 text-lg font-semibold">Join {invite.workspace_name}</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              You’ve been invited as {invite.role === 'admin' ? 'an admin' : 'a team member'} (
              {invite.email}).
            </p>
            <div className="mt-6">
              {user ? (
                <AcceptInviteButton token={token} />
              ) : (
                <div className="grid gap-2">
                  <Button asChild size="lg">
                    <Link href={`/signup?next=/invite/${token}`}>Create an account</Link>
                  </Button>
                  <Button asChild variant="secondary" size="lg">
                    <Link href={`/login?next=/invite/${token}`}>I already have an account</Link>
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
