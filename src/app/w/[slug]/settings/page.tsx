import type { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can, isBlockedInDemo } from '@/lib/auth/permissions'
import { DangerZone, GeneralSettingsForm } from './general-settings'
import { ThresholdForm } from './threshold-form'

export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const canEdit =
    can(ctx.role, 'workspace.settings') &&
    !(ctx.workspace.is_demo && isBlockedInDemo('workspace.settings'))
  const canDelete = can(ctx.role, 'workspace.delete') && !ctx.workspace.is_demo

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>
              {canEdit
                ? 'Workspace name shown to your team.'
                : ctx.workspace.is_demo
                  ? 'Settings are read-only in the shared demo.'
                  : 'Only owners and admins can change these settings.'}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <GeneralSettingsForm
            slug={slug}
            initial={{ name: ctx.workspace.name }}
            isDisabled={!canEdit}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Automation</CardTitle>
            <CardDescription>
              Emails classified below this confidence are held in the review queue instead of being
              routed by rules.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ThresholdForm
            slug={slug}
            initial={Math.round(Number(ctx.workspace.review_threshold) * 100)}
            isDisabled={!canEdit}
          />
        </CardContent>
      </Card>
      {canDelete && <DangerZone slug={slug} />}
    </div>
  )
}
