import { expect, test, type Page } from '@playwright/test'
import { DEMO, signIn } from './helpers'

const overflows = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

test('public and app pages fit a phone screen', async ({ page }) => {
  for (const path of ['/', '/pricing', '/login']) {
    await page.goto(path)
    expect(await overflows(page), `${path} overflows`).toBe(false)
  }
  await signIn(page, DEMO.email, DEMO.password)
  await page.waitForURL(/\/w\/demo/)
  for (const sub of [
    '',
    '/inbox',
    '/drafts',
    '/tasks',
    '/runs',
    '/rules',
    '/mailboxes',
    '/integrations',
    '/departments',
  ]) {
    await page.goto(`/w/demo${sub}`)
    expect(await overflows(page), `${sub || 'overview'} overflows`).toBe(false)
  }
  await page.goto('/w/demo/inbox')
  await page
    .getByRole('link', { name: /Tax invoice/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Automation log' })).toBeVisible()
  expect(await overflows(page), 'email detail overflows').toBe(false)
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: /^Rules$/ }).click()
  await expect(page).toHaveURL(/\/rules$/)
})
