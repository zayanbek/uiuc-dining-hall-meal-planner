// Reopening a meal already opened shows the copy saved on the phone at once, then notes what the fresh copy changed.

import { expect, test, type Page } from '@playwright/test'
import sampleMenu from './fixtures/isr-dinner.json' with { type: 'json' }

type SampleMenu = typeof sampleMenu

/** Every hall serves `menu`; `delayMs` holds each answer back, like a slow connection. */
async function serveMenu(page: Page, menu: SampleMenu, delayMs = 0) {
  await page.unroute('**/api/menu?*')
  await page.route('**/api/menu?*', async (route) => {
    const query = new URL(route.request().url()).searchParams
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs))
    await route
      .fulfill({ json: { ...menu, hall: query.get('hall'), date: query.get('date'), meal: query.get('meal') } })
      .catch(() => {}) // The page may have moved on while this answer was held back.
  })
  await page.route('**/api/ratings', (route) => route.fulfill({ json: {} }))
}

test('a meal opened before shows at once, then says what changed', async ({ page }) => {
  await serveMenu(page, sampleMenu)
  await page.goto('/')
  const welcome = page.getByRole('region', { name: 'Welcome' })
  await welcome.getByRole('button', { name: /^Vegetarian/ }).click()
  await welcome.getByRole('button', { name: 'Start with Vegetarian →' }).click()
  await expect(page.getByText('Pita Bread').first()).toBeAttached()

  await test.step('reopened on a slow connection, the saved menu shows with no loading', async () => {
    const withoutQuinoa: SampleMenu = {
      ...sampleMenu,
      stations: sampleMenu.stations.map((station) => ({
        ...station,
        dishes: station.dishes.filter((dish) => dish.name !== 'Quinoa'),
      })),
    }
    await serveMenu(page, withoutQuinoa, 3000)
    await page.reload()
    await expect(page.getByText('Pita Bread').first()).toBeAttached({ timeout: 1500 })
    await expect(page.getByText(/^Loading/)).toBeHidden()
  })

  await test.step('once the fresh copy arrives, a slide-out says what changed', async () => {
    const note = page.getByRole('complementary', { name: 'Menu updated' })
    await expect(note).toContainText('changed since you last opened it. Removed Quinoa.')
    await expect(note).toBeInViewport()
    await note.getByRole('button', { name: 'OK' }).click()
    await expect(note).toBeHidden()
  })
})
