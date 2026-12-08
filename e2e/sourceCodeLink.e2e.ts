// Every screen ends with a link to the app's public code on GitHub.

import { expect, test } from '@playwright/test'
import sampleMenu from './fixtures/isr-dinner.json' with { type: 'json' }

test('every screen links to the code on GitHub at the bottom', async ({ page }) => {
  await page.route('**/api/menu?*', (route) => route.fulfill({ json: sampleMenu }))
  await page.route('**/api/ratings', (route) => route.fulfill({ json: {} }))
  await page.goto('/')
  const welcome = page.getByRole('region', { name: 'Welcome' })
  await welcome.getByRole('button', { name: /^Vegetarian/ }).click()
  await welcome.getByRole('button', { name: 'Start with Vegetarian →' }).click()

  const screens = ['🍽️ Plan', '📅 Ahead', '📈 Log', '🎯 Goals', 'Settings']
  for (const screen of screens) {
    await page.getByRole('button', { name: screen, exact: true }).click()
    const link = page.getByRole('link', { name: 'View the code on GitHub' })
    await expect(link, screen).toHaveAttribute('href', 'https://github.com/zayanbek/uiuc-dining-hall-meal-planner')
    // It's the last thing on the screen, after everything else in the page's main area.
    const isLast = await link.evaluate((element) => {
      const main = element.closest('main')!
      return main.lastElementChild === element.closest('footer')
    })
    expect(isLast, screen).toBe(true)
  }
})
