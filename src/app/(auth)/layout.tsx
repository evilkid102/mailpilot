import type { ReactNode } from 'react'
import { Logo } from '@/components/brand'
import { AuthShowcase } from './showcase'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[380px]">{children}</div>
        </div>
        <p className="text-muted-foreground text-xs">© {new Date().getFullYear()} MailPilot</p>
      </main>
      <AuthShowcase />
    </div>
  )
}
