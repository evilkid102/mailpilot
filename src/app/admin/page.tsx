import { formatRelativeTime } from '@/lib/shared'
import { CheckCircle2, XCircle } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Logo } from '@/components/brand'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { requirePlatformAdmin } from '@/lib/auth/dal'
import { features } from '@/lib/env'
import { loadAdminOverview } from '@/lib/data/admin'
import { WorkspaceAdminControls } from './workspace-controls'

export const metadata: Metadata = { title: 'Admin', robots: { index: false } }

export default async function AdminPage() {
  const admin = await requirePlatformAdmin()
  const data = await loadAdminOverview()
  const rows = data.workspaces
  const isDbHealthy = data.isDbHealthy

  const health = [
    {
      label: 'Database',
      isOk: isDbHealthy,
      detail: isDbHealthy ? `${data.dbLatencyMs} ms` : 'Query failed',
    },
    {
      label: 'AI (Anthropic)',
      isOk: features.ai,
      detail: features.ai ? 'Configured' : 'Demo AI in use',
    },
    {
      label: 'Outbound email',
      isOk: features.email,
      detail: features.email ? 'Resend configured' : 'Not configured',
    },
    {
      label: 'Billing (Stripe)',
      isOk: features.billing,
      detail: features.billing ? 'Configured' : 'Disabled',
    },
    { label: 'Public demo', isOk: features.demo, detail: features.demo ? 'Enabled' : 'Disabled' },
  ]

  return (
    <div className="bg-background min-h-dvh">
      <header className="border-border bg-surface flex h-14 items-center gap-3 border-b px-6">
        <Logo />
        <Badge tone="red">Platform admin</Badge>
        <span className="text-muted-foreground ml-auto text-[13px]">{admin.email}</span>
        <Link
          href="/onboarding"
          className="text-muted-foreground hover:text-foreground text-[13px]"
        >
          Exit
        </Link>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['Workspaces', rows.length],
            ['Users', data.userCount],
            ['Emails received (30d)', data.emails30d],
            ['Paying subscriptions', data.payingCount],
          ].map(([label, value]) => (
            <Card key={label} className="p-4">
              <p className="text-muted-foreground text-[12.5px]">{label}</p>
              <p className="tabular mt-1 text-2xl font-semibold">{value}</p>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Workspaces</CardTitle>
            </CardHeader>
            <div className="border-border overflow-x-auto border-t">
              <table className="w-full text-[13px]">
                <thead className="bg-surface-muted/50 text-muted-foreground text-[12px]">
                  <tr>
                    {['Workspace', 'Members', 'Mailboxes', 'Created', 'Plan / status'].map((h) => (
                      <th key={h} scope="col" className="px-4 py-2 text-left font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {rows.map((w) => (
                    <tr key={w.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium">
                          {w.name} {w.is_demo && <Badge tone="amber">demo</Badge>}
                        </p>
                        <p className="text-muted-foreground text-[12px]">/{w.slug}</p>
                      </td>
                      <td className="tabular px-4 py-2.5">{w.memberships[0]?.count ?? 0}</td>
                      <td className="tabular px-4 py-2.5">{w.mailboxes[0]?.count ?? 0}</td>
                      <td className="text-muted-foreground px-4 py-2.5">
                        {formatRelativeTime(w.created_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        <WorkspaceAdminControls
                          workspaceId={w.id}
                          plan={w.plan}
                          status={w.status}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>System health</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {health.map((h) => (
                  <p key={h.label} className="flex items-center gap-2 text-[13px]">
                    {h.isOk ? (
                      <CheckCircle2 className="size-4 text-emerald-600" />
                    ) : (
                      <XCircle className="text-muted-foreground size-4" />
                    )}
                    <span className="flex-1">{h.label}</span>
                    <span className="text-muted-foreground text-[12px]">{h.detail}</span>
                  </p>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Recent audit activity</CardTitle>
              </CardHeader>
              <ul className="divide-border border-border max-h-96 divide-y overflow-y-auto border-t">
                {data.activity.map((a) => (
                  <li key={a.id} className="px-5 py-2 text-[12.5px]">
                    <span className="font-mono">{a.action}</span>
                    <span className="text-muted-foreground block">
                      {a.workspaces?.name ?? 'Platform'} · {formatRelativeTime(a.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
