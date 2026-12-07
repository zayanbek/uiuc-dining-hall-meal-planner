// A first-time classmate's three tasks, in a fresh browser at iPhone size: build a plate, log it, set goals.
// Every hall serves a saved ISR dinner (e2e/fixtures), so the test doesn't depend on today's real menus.

import { expect, test, type Page } from '@playwright/test'
import sampleMenu from './fixtures/isr-dinner.json' with { type: 'json' }

async function serveSampleMenus(page: Page) {
  await page.route('**/api/menu?*', (route) => {
    const query = new URL(route.request().url()).searchParams
    return route.fulfill({
      json: { ...sampleMenu, hall: query.get('hall'), date: query.get('date'), meal: query.get('meal') },
    })
  })
  // No one has rated anything, and a rating is never sent anywhere.
  await page.route('**/api/ratings', (route) => route.fulfill({ json: {} }))
}

test('a first-time classmate builds a plate, logs it, and sets their own targets', async ({ page }) => {
  await serveSampleMenus(page)
  await page.goto('/')

  await test.step('picks a diet on the welcome card', async () => {
    const welcome = page.getByRole('region', { name: 'Welcome' })
    await welcome.getByRole('button', { name: /^Vegetarian/ }).click()
    await expect(welcome).toBeVisible()
    await welcome.getByRole('button', { name: 'Start with Vegetarian →' }).click()
    await expect(welcome).toBeHidden()
    await expect(page.getByRole('button', { name: /Diet.*Vegetarian/ })).toBeVisible()
  })

  await test.step('builds a plate', async () => {
    await page.getByRole('button', { name: /Build my plate/ }).click()
    await page.getByRole('button', { name: /Surprise me/ }).click()
    await expect(page.getByText(/\d+ \/ 30 g protein/)).toBeVisible()
  })

  await test.step('taps Vegetables and its details open right under the plate', async () => {
    await page.getByRole('button', { name: /^Vegetables\b/ }).click()
    const details = page.locator('.section-detail')
    await expect(details.getByRole('heading', { name: 'Vegetables' })).toBeInViewport()
    // Above the totals and "I ate this plate", not below them.
    const detailsTop = (await details.boundingBox())!.y
    const ateButtonTop = (await page.getByRole('button', { name: '🍽️ I ate this plate' }).boundingBox())!.y
    expect(detailsTop).toBeLessThan(ateButtonTop)
  })

  await test.step('logs the plate', async () => {
    await page.getByRole('button', { name: '🍽️ I ate this plate' }).click()
    await expect(page.getByText('✓ Logged to your meal log')).toBeVisible()
  })

  await test.step('sees the plate on the Log tab', async () => {
    await page.getByRole('button', { name: '📈 Log' }).click()
    await expect(page.getByText('No meals logged yet.')).toBeHidden()
    await expect(page.getByText(/· ISR$/).first()).toBeVisible()
  })

  await test.step('types 100 g of protein and 2,200 calories on Goals', async () => {
    await page.getByRole('button', { name: '🎯 Goals' }).click()
    await page.getByRole('radio', { name: 'I know my numbers' }).click()
    await page.locator('.goals-field', { hasText: 'Daily protein' }).getByRole('textbox').fill('100')
    await page.locator('.goals-field', { hasText: 'Daily calories' }).getByRole('textbox').fill('2,200')
    await page.getByRole('button', { name: 'Save goals' }).click()
    await expect(page.getByText(/^Saved ✓/)).toBeVisible()
    // On a phone the message can be below the fold, so the button itself must say it saved.
    await expect(page.getByRole('button', { name: '✓ Saved' })).toBeInViewport()
  })

  await test.step('the plate now aims for a third of the protein, 33 g, and is still logged', async () => {
    await page.getByRole('button', { name: '🍽️ Plan' }).click()
    await expect(page.getByText(/\d+ \/ 33 g protein/)).toBeVisible()
    await expect(page.getByText('✓ Logged to your meal log')).toBeVisible()
  })

  await test.step("Log shows today's calories and protein against the new targets", async () => {
    await page.getByRole('button', { name: '📈 Log' }).click()
    const today = page.getByRole('region', { name: 'Today so far' })
    await expect(today.getByText(/^[\d,]+ \/ 2,200 cal$/)).toBeVisible()
    await expect(today.getByText(/^\d+ \/ 100 g protein$/)).toBeVisible()
  })
})
