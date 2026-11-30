import { expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

export const DEMO = { email: 'demo@mailpilot.test', password: 'demo-password-123' }
export const MEMBER = { email: 'priya@mailpilot.test', password: 'demo-password-123' }
const MAILPIT = 'http://127.0.0.1:58324'

export function uniqueEmail(prefix = 'e2e'): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@example.com`
}

export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

export async function signUpWithWorkspace(
  page: Page,
  opts: { email: string; password: string; workspace: string },
): Promise<string> {
  await page.goto('/signup')
  await page.getByLabel('Your name').fill('E2E Tester')
  await page.getByLabel('Work email').fill(opts.email)
  await page.getByLabel('Password').fill(opts.password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/onboarding/)
  await page
    .getByLabel('Company or team name')
    .fill(`${opts.workspace} ${randomUUID().slice(0, 5)}`)
  const slug = await page.getByLabel('Workspace URL').inputValue()
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await expect(page).toHaveURL(new RegExp(`/w/${slug}`))
  return slug
}

export async function latestEmailText(to: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)
    const body = (await res.json()) as { messages?: Array<{ ID: string }> }
    const id = body.messages?.[0]?.ID
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as {
        Text: string
        HTML: string
      }
      return msg.Text || msg.HTML
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`No email arrived for ${to}`)
}
