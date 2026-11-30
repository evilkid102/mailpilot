import { Reveal } from '@/components/motion'
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDashed,
  FileSearch,
  Hash,
  MessageSquareReply,
  ShieldCheck,
  Sparkles,
  Webhook,
  Workflow,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { features as configured } from '@/lib/env'
import { DemoButton } from './demo-button'
import { HeroDemo } from './hero-demo'

export const metadata: Metadata = {
  title: { absolute: 'MailPilot: email automation for busy teams' },
  description:
    'MailPilot reads every incoming email, classifies it, pulls out the key facts and routes it to the right team, with a log of every step and a person in control of every reply.',
  alternates: { canonical: '/' },
}

const STEPS = [
  {
    icon: Building2,
    title: 'Forward your shared inbox',
    body: 'Point accounts@, hello@ or jobs@ at a secure MailPilot address. Works with any provider, with no Google or Microsoft app approval needed.',
  },
  {
    icon: Workflow,
    title: 'Describe your routing',
    body: 'Simple rules: when an email is an invoice, route it to Accounts Payable, create a task and post in Slack. Test each rule against real mail before you turn it on.',
  },
  {
    icon: Activity,
    title: 'Watch it run',
    body: 'Every email gets a step-by-step log. Low-confidence emails wait for a person. Failures retry on their own, without repeating steps that already worked.',
  },
]

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Classification you can tune',
    body: 'Invoices, leads, complaints, HR, purchase orders, or your own categories. Claude when you add an API key, keyword rules when you don’t.',
  },
  {
    icon: FileSearch,
    title: 'Attachments read for you',
    body: 'Text from PDFs and spreadsheets is pulled out and used for classification. Amounts, references and due dates are surfaced, never guessed.',
  },
  {
    icon: Workflow,
    title: 'Trigger → condition → action',
    body: 'Route, assign, tag, create tasks, draft replies, notify Slack or send to your CRM by signed webhook.',
  },
  {
    icon: MessageSquareReply,
    title: 'Replies stay human',
    body: 'AI drafts a reply; a person edits and approves it. Automatic replies need an explicit, per-rule opt-in.',
  },
  {
    icon: Activity,
    title: 'Monitoring built in',
    body: 'Run history, step logs, success rates and processing times. Failed runs are retried with backoff and dead-lettered for a person.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for business mail',
    body: 'Workspace isolation in the database, encrypted integration secrets, private attachment storage and an audit trail.',
  },
]

const INTEGRATIONS: Array<{ name: string; status: 'available' | 'planned'; note: string }> = [
  {
    name: 'Any mailbox via forwarding',
    status: 'available',
    note: 'Postmark, Mailgun or SendGrid inbound, or plain forwarding',
  },
  { name: 'Slack', status: 'available', note: 'Incoming webhooks per channel' },
  {
    name: 'CRM / Zapier / Make / n8n',
    status: 'available',
    note: 'Signed JSON webhooks with retries',
  },
  { name: 'Email replies', status: 'available', note: 'Sent through Resend once approved' },
  {
    name: 'Gmail API',
    status: 'planned',
    note: 'Needs Google’s restricted-scope security assessment',
  },
  { name: 'Microsoft 365 Graph', status: 'planned', note: 'Needs a verified Microsoft Entra app' },
]

const FAQ = [
  {
    q: 'Do you need access to our Google or Microsoft account?',
    a: 'No. MailPilot receives mail you forward to it, through an inbound webhook. You keep full control of your mailbox, and you can stop at any time by removing the forward.',
  },
  {
    q: 'Will it reply to customers on its own?',
    a: 'Not unless you explicitly allow it on a specific rule (Business plan). By default, MailPilot drafts replies and a person approves every one.',
  },
  {
    q: 'How accurate is the classification?',
    a: 'It depends on your mail and your categories, so we don’t quote a number. Every decision shows its confidence, low-confidence emails go to a review queue, and you can test rules against your own emails before switching them on.',
  },
  {
    q: 'What happens when Slack or our CRM is down?',
    a: 'The run retries after 1, 5 and 25 minutes. Steps that already succeeded aren’t repeated, so nobody gets duplicate notifications. If it still fails, it waits in Runs for a person to retry.',
  },
]

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(91_79_217/0.14),transparent)] dark:bg-[radial-gradient(closest-side,rgb(109_102_232/0.24),transparent)]"
        />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-6 pt-20 pb-24 lg:grid-cols-[1fr_1fr] lg:items-center lg:pt-28">
          <div>
            <Reveal>
              <p className="border-border bg-surface text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12.5px] shadow-xs">
                <span className="bg-spark-400 size-1.5 rounded-full" aria-hidden /> For shared
                inboxes in finance, support, sales and HR
              </p>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="font-display mt-6 text-[44px] leading-[1.04] font-semibold tracking-[-0.03em] md:text-[60px]">
                Every email,{' '}
                <span className="text-brand-600 dark:text-brand-300">
                  sorted before you open it.
                </span>
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="text-muted-foreground mt-6 max-w-xl text-[17px] leading-relaxed">
                MailPilot reads incoming mail and attachments, classifies it, pulls out the key
                facts and routes it to the right team, then shows you exactly what it did. People
                stay in charge of anything that leaves the building.
              </p>
            </Reveal>
            <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/signup">
                  Start free <ArrowRight />
                </Link>
              </Button>
              {configured.demo && <DemoButton />}
            </Reveal>
            <Reveal delay={0.2}>
              <p className="text-muted-foreground mt-4 text-[12.5px]">
                Free for one mailbox. No credit card. Works with any email provider.
              </p>
            </Reveal>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section id="how" className="border-border bg-surface border-t py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal onScroll>
            <h2 className="font-display max-w-2xl text-[34px] font-semibold tracking-tight md:text-[42px]">
              Running in an afternoon, not a project.
            </h2>
          </Reveal>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.title} onScroll delay={i * 0.08}>
                <li className="border-border bg-background h-full rounded-xl border p-6">
                  <span className="bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200 inline-flex size-9 items-center justify-center rounded-lg">
                    <s.icon className="size-[18px]" />
                  </span>
                  <h3 className="mt-4 text-[15.5px] font-semibold">
                    <span className="text-muted-foreground mr-1.5 font-mono text-[12px]">
                      0{i + 1}
                    </span>
                    {s.title}
                  </h3>
                  <p className="text-muted-foreground mt-1.5 text-[14px] leading-relaxed">
                    {s.body}
                  </p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal onScroll>
            <h2 className="font-display max-w-2xl text-[34px] font-semibold tracking-tight md:text-[42px]">
              The sorting, handled. The judgement, yours.
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-x-10 gap-y-12 md:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} onScroll delay={(i % 3) * 0.06}>
                <f.icon className="text-brand-600 dark:text-brand-300 size-5" />
                <h3 className="mt-4 text-[15px] font-semibold">{f.title}</h3>
                <p className="text-muted-foreground mt-1.5 text-[14px] leading-relaxed">{f.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="integrations" className="border-border bg-surface border-t py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal onScroll>
            <h2 className="font-display text-[32px] font-semibold tracking-tight md:text-[40px]">
              Integrations, honestly.
            </h2>
            <p className="text-muted-foreground mt-3 max-w-2xl text-[15px]">
              What works today, and what needs a platform’s approval first.
            </p>
          </Reveal>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {INTEGRATIONS.map((it, i) => (
              <Reveal key={it.name} onScroll delay={(i % 3) * 0.05}>
                <li className="border-border bg-background h-full rounded-xl border p-5">
                  <p className="flex items-center gap-2 text-[14.5px] font-semibold">
                    {it.status === 'available' ? (
                      <CheckCircle2 className="size-4 text-emerald-600" />
                    ) : (
                      <CircleDashed className="text-muted-foreground size-4" />
                    )}
                    {it.name}
                  </p>
                  <p className="text-muted-foreground mt-1 text-[12.5px] font-medium">
                    {it.status === 'available' ? 'Available now' : 'Planned'}
                  </p>
                  <p className="text-muted-foreground mt-2 text-[13.5px]">{it.note}</p>
                </li>
              </Reveal>
            ))}
          </ul>
          <p className="text-muted-foreground mt-6 flex items-center gap-2 text-[13px]">
            <Webhook className="size-4" /> Every outbound webhook is HMAC-signed and carries an
            idempotency key. <Hash className="ml-2 size-4" /> Slack URLs are stored encrypted.
          </p>
        </div>
      </section>

      <section className="py-24">
        <div className="mx-auto max-w-3xl px-6">
          <Reveal onScroll>
            <h2 className="font-display text-center text-[34px] font-semibold tracking-tight">
              Questions
            </h2>
          </Reveal>
          <dl className="divide-border border-border mt-10 divide-y border-y">
            {FAQ.map((f) => (
              <Reveal key={f.q} onScroll>
                <details className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-medium">
                    <dt>{f.q}</dt>
                    <span
                      aria-hidden
                      className="text-muted-foreground transition-transform duration-200 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <dd className="text-muted-foreground mt-2 text-[14.5px] leading-relaxed">
                    {f.a}
                  </dd>
                </details>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section className="px-6 pb-24">
        <Reveal
          onScroll
          className="bg-ink-950 relative mx-auto max-w-5xl overflow-hidden rounded-2xl px-8 py-14 text-center text-white"
        >
          <span
            aria-hidden
            className="bg-brand-500/30 absolute -top-16 -right-16 size-56 rounded-full blur-3xl"
          />
          <h2 className="font-display relative text-[34px] font-semibold tracking-tight md:text-[44px]">
            Give your team its mornings back.
          </h2>
          <p className="relative mx-auto mt-3 max-w-lg text-[15.5px] text-zinc-400">
            Create a mailbox, send a test email and watch it get sorted, in under five minutes.
          </p>
          <Button asChild size="lg" className="relative mt-7">
            <Link href="/signup">
              Start free <ArrowRight />
            </Link>
          </Button>
        </Reveal>
      </section>
    </>
  )
}
