import type { ReactNode } from 'react'
import { SettingsNav } from './settings-nav'

export default async function SettingsLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <h1 className="mb-5 text-xl font-semibold tracking-tight">Settings</h1>
      <SettingsNav slug={slug} />
      <div className="mt-6">{children}</div>
    </div>
  )
}
