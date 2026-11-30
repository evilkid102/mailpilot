import 'server-only'
import { getAi } from '@/lib/ai'
import { sendEmail } from '@/lib/email/sender'
import { publicEnv } from '@/lib/env'
import { createAdminClient } from '@/lib/supabase/admin'
import { runWorker } from './worker'

export async function processQueueNow() {
  await runWorker({ db: createAdminClient(), ai: getAi(), sendEmail, appUrl: publicEnv.appUrl })
}
