import { expect, test } from '@playwright/test'
import { signUpWithWorkspace, uniqueEmail } from './helpers'

test('a new workspace sets up a mailbox and a rule, and email is routed automatically', async ({
  page,
}) => {
  const slug = await signUpWithWorkspace(page, {
    email: uniqueEmail('ops'),
    password: 'correct-horse-battery',
    workspace: 'Pilot Ops',
  })

  await page.goto(`/w/${slug}/mailboxes`)
  await page.getByRole('button', { name: 'Add mailbox' }).first().click()
  await page.getByLabel('Name', { exact: true }).fill('Accounts inbox')
  await page.getByRole('button', { name: 'Create mailbox' }).click()
  await expect(page.getByLabel('Inbound URL')).toHaveValue(/\/api\/inbound\/[0-9a-f]{48}$/)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Send a test email' }).click()
  await page.getByRole('button', { name: 'Send & process' }).click()
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/)
  await expect(page.getByText('Needs review').first()).toBeVisible()
  await expect(page.getByText('No rule routed this email')).toBeVisible()
  await expect(page.getByText('$642.80', { exact: true })).toBeVisible()

  await page.goto(`/w/${slug}/rules/new`)
  await page.getByLabel('Rule name').fill('Invoices to AP')
  await page.getByRole('combobox', { name: 'Value' }).click()
  await page.getByRole('option', { name: 'Invoices' }).click()
  await page.getByRole('button', { name: 'Run test' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Would match' })).toBeVisible()
  await page.getByRole('button', { name: 'Add action' }).click()
  await page.getByRole('combobox', { name: 'Action' }).nth(1).click()
  await page.getByRole('option', { name: 'Create task' }).click()
  await page.getByRole('button', { name: 'Create rule' }).click()
  await expect(page).toHaveURL(new RegExp(`/w/${slug}/rules$`))
  await expect(page.getByRole('link', { name: 'Invoices to AP' })).toBeVisible()

  await page.goto(`/w/${slug}/mailboxes`)
  await page.getByRole('button', { name: 'Send a test email' }).click()
  await page.getByRole('button', { name: 'Send & process' }).click()
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/)
  await expect(page.getByText('Routed').first()).toBeVisible()
  await expect(page.getByText('Routed to Accounts Payable')).toBeVisible()
  await expect(page.getByText('Rule: Invoices to AP')).toBeVisible()
  await page.goto(`/w/${slug}/tasks`)
  await expect(page.getByText('Follow up: Tax invoice INV-30211 for December')).toBeVisible()
})

test('a reply is drafted, approved and marked sent; nothing is sent without approval', async ({
  page,
}) => {
  const slug = await signUpWithWorkspace(page, {
    email: uniqueEmail('reply'),
    password: 'correct-horse-battery',
    workspace: 'Reply Co',
  })
  await page.goto(`/w/${slug}/mailboxes?new=1`)
  await page.getByLabel('Name', { exact: true }).fill('Hello')
  await page.getByRole('button', { name: 'Create mailbox' }).click()
  await expect(page.getByLabel('Inbound URL')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Send a test email' }).click()
  await page.getByRole('button', { name: 'Sales enquiry' }).click()
  await page.getByRole('button', { name: 'Send & process' }).click()
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/)

  await page.getByRole('button', { name: 'Generate draft' }).click()
  await expect(page.getByText('Awaiting approval')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('Approved', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mark as sent elsewhere' }).click()
  await expect(page.getByText('Sent', { exact: true })).toBeVisible()
})

test('the inbound webhook rejects unknown tokens and bad payloads', async ({ request }) => {
  const unknown = await request.post(`/api/inbound/${'0'.repeat(48)}`, {
    data: { from: 'a@b.example', subject: 'x' },
  })
  expect(unknown.status()).toBe(404)
  const malformed = await request.post('/api/inbound/not-a-token', { data: {} })
  expect(malformed.status()).toBe(404)
})
