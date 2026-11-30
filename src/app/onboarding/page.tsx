import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Logo } from '@/components/brand'
import { requireUser } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import { CreateWorkspaceForm } from './create-workspace-form'

export const metadata: Metadata = { title: 'Set up your workspace' }

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>
}) {
  const user = await requireUser('/onboarding')
  const { new: isCreatingAnother } = await searchParams
  const supabase = await createClient()
  const { data: memberships } = await supabase
    .from('memberships')
    .select('workspaces(slug, is_demo)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })

  const workspaces = (memberships ?? []).flatMap((m) => (m.workspaces ? [m.workspaces] : []))
  if (!isCreatingAnother && workspaces.length > 0) {
    const preferred = workspaces.find((w) => !w.is_demo) ?? workspaces[0]!
    redirect(`/w/${preferred.slug}`)
  }
  if (!isCreatingAnother && user.isPlatformAdmin) redirect('/admin')

  return (
    <div className="bg-background flex min-h-dvh flex-col px-6 py-8">
      <Logo />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
        <p className="text-accent text-[13px] font-medium">Step 1 of 1</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          {user.fullName ? `Welcome, ${user.fullName.split(' ')[0]}.` : 'Welcome.'} Let’s set up
          your workspace.
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          A workspace holds your mailboxes, rules and departments. Default categories and
          departments are created for you, and you can invite teammates next.
        </p>
        <div className="mt-8">
          <CreateWorkspaceForm />
        </div>
      </main>
    </div>
  )
}
