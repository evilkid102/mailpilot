import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Sora } from 'next/font/google'
import Script from 'next/script'
import type { ReactNode } from 'react'
import { Toaster } from '@/components/ui/toaster'
import { publicEnv } from '@/lib/env'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })
const sora = Sora({ variable: '--font-sora', subsets: ['latin'] })

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.appUrl),
  title: {
    default: 'MailPilot: email automation for busy teams',
    template: '%s · MailPilot',
  },
  description:
    'MailPilot reads every incoming email, classifies it, pulls out the key facts and routes it to the right team, with a log of every step and a person in control of every reply.',
  applicationName: 'MailPilot',
  openGraph: { type: 'website', siteName: 'MailPilot' },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#0c0c0e' },
  ],
}

const THEME_SCRIPT = `try{var t=localStorage.getItem('mp-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${sora.variable} h-full`}
    >
      <body className="min-h-full">
        <Script id="theme" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        {children}
        <Toaster />
      </body>
    </html>
  )
}
