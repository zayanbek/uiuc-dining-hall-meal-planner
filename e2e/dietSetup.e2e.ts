// A first visit and Settings → Diet: the header waits for a diet, Start names the allergies, Milk is one switch in
// Settings, and each diet has one Save.

import { expect, test } from '@playwright/test'
import sampleMenu from './fixtures/isr-dinner.json' with { type: 'json' }

test('a first-time visitor picks Halal and No milk, then saves a plan from Settings with one Save', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/menu?*', (route) => route.fulfill({ json: sampleMenu }))
  await page.route('**/api/ratings', (route) => route.fulfill({ json: {} }))
  await page.goto('/')
  const welcome = page.getByRole('region', { name: 'Welcome' })

  await test.step('the header waits for a diet to be picked', async () => {
    await expect(page.getByRole('button', { name: /^Diet\s*:\s*Select a diet$/ })).toBeVisible()
  })

  await test.step('Start names the diet and the allergy', async () => {
    await welcome
      .getByRole('button', { name: /^Halal/ })
      .first()
      .click()
    await welcome.getByRole('button', { name: '+ No milk' }).click()
    await welcome.getByRole('button', { name: 'Start with Halal · No milk →' }).click()
    await expect(page.getByRole('button', { name: /^Diet\s*:\s*Halal$/ })).toBeVisible()
  })

  await test.step('Settings shows Milk once, under Allergies', async () => {
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(
      page.getByRole('group', { name: 'Allergens to avoid' }).getByRole('button', { name: '✓ Milk' }),
    ).toBeVisible()
    await expect(page.getByText(/Milk & dairy/)).toHaveCount(0)
  })

  await test.step('the diet has one Save, which applies the rules when no plan name is typed', async () => {
    const diet = page.getByRole('radiogroup', { name: 'Diet' })
    await expect(diet.getByRole('button', { name: 'Save', exact: true })).toHaveCount(1)
    await diet.getByRole('button', { name: '+ Eggs' }).click()
    await diet.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('✓ Saved. The menu now checks your rules.')).toBeVisible()
  })

  await test.step('with a plan name, the same Save keeps it as a plan', async () => {
    const diet = page.getByRole('radiogroup', { name: 'Diet' })
    await diet.getByRole('textbox', { name: 'Plan name' }).fill('No eggs week')
    await diet.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('✓ Saved as No eggs week. Switch plans anytime from Diet at the top.')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Diet\s*:\s*📋 No eggs week$/ })).toBeVisible()
  })
})
