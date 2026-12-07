// Zayan's check for food from outside the dining halls: add a protein bar on Log, see Today so far go up, then add it
// again with one tap from Your foods.

import { expect, test } from '@playwright/test'
import sampleMenu from './fixtures/isr-dinner.json' with { type: 'json' }

test('adds a protein bar on Log and adds it again from Your foods', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // Plan opens first, so every hall serves the saved ISR dinner; nothing is rated.
  await page.route('**/api/menu?*', (route) => route.fulfill({ json: sampleMenu }))
  await page.route('**/api/ratings', (route) => route.fulfill({ json: {} }))
  await page.goto('/')
  await page.getByRole('button', { name: '📈 Log', exact: true }).click()
  const today = page.getByRole('region', { name: 'Today so far' })

  await test.step('adds a protein bar from the form', async () => {
    await page.getByRole('button', { name: '＋ Add food from outside the halls' }).click()
    await page.getByRole('radio', { name: 'Snack' }).click()
    await page.getByRole('textbox', { name: 'Food name' }).fill('Protein bar')
    await page.getByRole('textbox', { name: 'Calories' }).fill('200')
    await page.getByRole('textbox', { name: 'Protein in grams' }).fill('20')
    await page.getByRole('button', { name: "Add to today's log" }).click()
    await expect(page.getByText("✓ Added Protein bar to today's snack")).toBeVisible()
  })

  await test.step('Today so far and the list show it', async () => {
    await expect(today).toContainText('200 cal')
    await expect(today).toContainText('20 / ')
    await expect(page.getByText('Snack · Outside')).toBeVisible()
  })

  await test.step('adds it again with one tap from Your foods', async () => {
    await page.getByRole('button', { name: '＋ Add food from outside the halls' }).click()
    await expect(page.getByRole('heading', { name: 'Your foods' })).toBeVisible()
    await page.getByRole('radio', { name: 'Snack' }).click()
    await page.getByRole('button', { name: 'Add Protein bar' }).click()
    await expect(today).toContainText('400 cal')
    await expect(today).toContainText('40 / ')
  })

  await test.step('Undo takes the second one back off', async () => {
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(today).toContainText('200 cal')
  })

  await test.step('a form with no calories says what is missing', async () => {
    await page.getByRole('button', { name: '＋ Add food from outside the halls' }).click()
    await page.getByRole('textbox', { name: 'Food name' }).fill('Chips')
    await page.getByRole('button', { name: "Add to today's log" }).click()
    await expect(page.getByText('Type the calories, from the label or a guess.')).toBeVisible()
    await expect(today).toContainText('200 cal')
  })
})

test('on an empty Log, the Added note goes away once its food is deleted', async ({ page }) => {
  await page.route('**/api/menu?*', (route) => route.fulfill({ json: sampleMenu }))
  await page.route('**/api/ratings', (route) => route.fulfill({ json: {} }))
  await page.goto('/')
  await page.getByRole('button', { name: '📈 Log', exact: true }).click()
  await page.getByRole('button', { name: '＋ Add food from outside the halls' }).click()
  await page.getByRole('textbox', { name: 'Food name' }).fill('Protein bar')
  await page.getByRole('textbox', { name: 'Calories' }).fill('200')
  await page.getByRole('textbox', { name: 'Protein in grams' }).fill('20')
  await page.getByRole('button', { name: "Add to today's log" }).click()
  await page.getByRole('button', { name: /^Delete / }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('No meals logged yet.')).toBeVisible()
  await expect(page.getByText(/✓ Added Protein bar/)).toBeHidden()
})
