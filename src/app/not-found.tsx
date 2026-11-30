import Link from 'next/link'
import { Logo } from '@/components/brand'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="bg-background flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <p className="font-display text-brand-500 mt-10 text-[72px] leading-none">404</p>
      <h1 className="mt-3 text-lg font-semibold">This page doesn’t exist</h1>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        It may have been moved or deleted, or you might not have access to it.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Go home</Link>
      </Button>
    </div>
  )
}
