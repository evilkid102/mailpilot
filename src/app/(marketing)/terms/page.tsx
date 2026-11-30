import type { Metadata } from 'next'
import { LegalPage } from '../legal'

export const metadata: Metadata = { title: 'Terms of Service' }

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <h2>1. The service</h2>
      <p>
        MailPilot (“we”) is operated by [Company name], [address]. These terms govern your use of
        the MailPilot website and application.
      </p>
      <h2>2. Accounts</h2>
      <p>
        You are responsible for your account credentials and for activity in workspaces you own. You
        must provide accurate information and be at least 18 years old.
      </p>
      <h2>3. Your data</h2>
      <p>
        You own the content you submit. You grant us a limited licence to host and process it solely
        to provide the service, including sending it to our AI sub-processor when you use AI
        features.
      </p>
      <h2>4. Acceptable use</h2>
      <ul>
        <li>No unlawful, harassing or spam content.</li>
        <li>No attempts to access other workspaces’ data or disrupt the service.</li>
        <li>No reselling the service without a written agreement.</li>
      </ul>
      <h2>5. Plans and billing</h2>
      <p>
        Paid plans renew monthly until cancelled. Downgrades take effect at the end of the billing
        period. Fees are non-refundable except where required by law.
      </p>
      <h2>6. AI features</h2>
      <p>
        AI output may be inaccurate. You are responsible for reviewing AI-generated drafts before
        sending them.
      </p>
      <h2>7. Liability</h2>
      <p>
        The service is provided “as is”. To the extent permitted by law, our liability is limited to
        fees paid in the 12 months before the claim.
      </p>
      <h2>8. Contact</h2>
      <p>[support@yourdomain.com]</p>
    </LegalPage>
  )
}
