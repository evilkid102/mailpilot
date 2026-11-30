import type { Metadata } from 'next'
import { LegalPage } from '../legal'

export const metadata: Metadata = { title: 'Privacy Policy' }

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <h2>What we collect</h2>
      <ul>
        <li>Account data: name, email, hashed password.</li>
        <li>
          Workspace content: emails you forward to MailPilot (sender, subject, body, attachments),
          classifications, rules, replies and run logs.
        </li>
        <li>Usage data: feature usage counts used for plan limits.</li>
      </ul>
      <h2>How we use it</h2>
      <p>
        Only to provide and improve the service, process payments, and contact you about your
        account.
      </p>
      <h2>Sub-processors</h2>
      <ul>
        <li>Supabase (database, authentication), [region]</li>
        <li>Vercel (hosting)</li>
        <li>Anthropic (AI features, only when used)</li>
        <li>Stripe (payments)</li>
        <li>Resend (invitation emails, if enabled)</li>
        <li>
          Destinations you configure (Slack, CRM webhooks): email summaries and extracted facts
        </li>
      </ul>
      <h2>Retention and deletion</h2>
      <p>
        Deleting a workspace permanently deletes its emails, attachments and run history. Emails are
        processed by Anthropic only when AI classification is enabled. Account deletion requests:
        [privacy@yourdomain.com].
      </p>
      <h2>Security</h2>
      <p>
        Data is encrypted in transit, and every workspace is isolated by database row-level
        security.
      </p>
      <h2>Your rights</h2>
      <p>
        Depending on your location you may have rights to access, correct, export or delete your
        data. Contact [privacy@yourdomain.com].
      </p>
    </LegalPage>
  )
}
