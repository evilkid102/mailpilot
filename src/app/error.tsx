'use client'

import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div
      role="alert"
      className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center"
    >
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        An unexpected error occurred. Try again, and if it keeps happening, contact support
        {error.digest ? ` with reference ${error.digest}` : ''}.
      </p>
      <Button className="mt-6" variant="secondary" onClick={reset}>
        <RotateCcw /> Try again
      </Button>
    </div>
  )
}
