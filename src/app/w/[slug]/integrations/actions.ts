'use server'

import { randomBytes, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { decryptSecret, encryptSecret, requireEncryptionKey } from '@/lib/crypto'
import { features } from '@/lib/env'
import { maskUrl, postJson } from '@/lib/outbound/http'
import {
  allowPrivateWebhooks,
  assertSafeWebhookUrl,
  UnsafeUrlError,
} from '@/lib/outbound/url-guard'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { destinationSchema } from '@/lib/validation'

const uuid = z.string().uuid()
const notConfigured = () =>
  fail(
    'not_configured',
    'Integrations are disabled on this server: set CONNECTIONS_ENCRYPTION_KEY (see .env.example).',
  )

export async function createDestination(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'destinations.create', async (ctx) => {
    assertCan(ctx, 'integrations.manage')
    if (!features.integrations) return notConfigured()
    if (!ctx.limits.has_outbound_integrations)
      return fail(
        'upgrade_required',
        'Slack and webhook integrations are available on Pro and Business.',
      )
    const values = destinationSchema.parse(input)
    try {
      await assertSafeWebhookUrl(values.url, { allowPrivate: allowPrivateWebhooks() })
    } catch (err) {
      if (err instanceof UnsafeUrlError)
        return fail('validation', err.message, { url: err.message })
      throw err
    }
    if (
      values.kind === 'slack' &&
      !/^https:\/\/hooks\.slack\.com\//.test(values.url) &&
      !allowPrivateWebhooks()
    )
      return fail('validation', 'Slack incoming-webhook URLs start with https://hooks.slack.com/', {
        url: 'Use a Slack incoming-webhook URL',
      })
    const key = requireEncryptionKey()
    const secret =
      values.kind === 'webhook' ? `whsec_${randomBytes(24).toString('base64url')}` : null
    const supabase = await createClient()
    const { error } = await supabase.from('destinations').insert({
      workspace_id: ctx.workspace.id,
      kind: values.kind,
      name: values.name,
      url_hint: maskUrl(values.url),
      url_ciphertext: encryptSecret(values.url, key),
      secret_ciphertext: secret ? encryptSecret(secret, key) : null,
    })
    if (error) throw error
    revalidatePath(`/w/${slug}/integrations`)
    return ok({ secret })
  })
}

export async function setDestinationActive(slug: string, id: string, isActive: boolean) {
  return runWorkspaceAction(slug, 'destinations.toggle', async (ctx) => {
    assertCan(ctx, 'integrations.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('destinations')
      .update({ is_active: isActive })
      .eq('id', uuid.parse(id))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/integrations`)
    return ok()
  })
}

export async function deleteDestination(slug: string, id: string) {
  return runWorkspaceAction(slug, 'destinations.delete', async (ctx) => {
    assertCan(ctx, 'integrations.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('destinations')
      .delete()
      .eq('id', uuid.parse(id))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/integrations`)
    return ok()
  })
}

export async function testDestination(slug: string, id: string) {
  return runWorkspaceAction(slug, 'destinations.test', async (ctx) => {
    assertCan(ctx, 'integrations.manage')
    if (!features.integrations) return notConfigured()
    const supabase = await createClient()
    const { data: visible } = await supabase
      .from('destinations')
      .select('id, kind')
      .eq('id', uuid.parse(id))
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!visible) return fail('not_found', 'Destination not found.')
    // Secrets aren't readable by users; read them with the service role after the check above.
    const { data: dest } = await createAdminClient()
      .from('destinations')
      .select('url_ciphertext, secret_ciphertext')
      .eq('id', visible.id)
      .single()
    if (!dest) return fail('not_found', 'Destination not found.')
    const key = requireEncryptionKey()
    const payload =
      visible.kind === 'slack'
        ? { text: `✅ MailPilot test message from ${ctx.workspace.name}` }
        : { event: 'ping', delivery_id: `test_${randomUUID()}`, workspace: ctx.workspace.name }
    const outcome = await postJson(decryptSecret(dest.url_ciphertext, key), payload, {
      secret: dest.secret_ciphertext ? decryptSecret(dest.secret_ciphertext, key) : null,
      idempotencyKey: `test_${randomUUID()}`,
    })
    await createAdminClient()
      .from('destinations')
      .update(
        outcome.ok
          ? { last_success_at: new Date().toISOString(), last_error: null }
          : { last_error: outcome.error },
      )
      .eq('id', visible.id)
    revalidatePath(`/w/${slug}/integrations`)
    return outcome.ok ? ok({ status: outcome.status }) : fail('conflict', outcome.error)
  })
}
