// WCAG 2.1 AA check (axe-core) of every screen a first-time viewer reaches, in light and dark mode, at iPhone and
// laptop width. axe finds what a tool can find (contrast, names, labels, structure); visible keyboard focus and
// fitting a narrow screen with wider text spacing get their own tests below.

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import sampleMenu from './fixtures/isr-dinner.json' with { type: 'json' }

const WCAG_21_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function serveSampleMenus(page: Page) {
  await page.route('**/api/menu?*', (route) => {
    const query = new URL(route.request().url()).searchParams
    return route.fulfill({
      json: { ...sampleMenu, hall: query.get('hall'), date: query.get('date'), meal: query.get('meal') },
    })
  })
  await page.route('**/api/ratings', (route) => route.fulfill({ json: {} }))
}

/** Every WCAG 2.1 AA problem axe finds on the screen as it is, one line each, like "color-contrast: .dish-detail". */
async function problemsOn(page: Page, screen: string): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_21_AA).analyze()
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${screen} · ${violation.id}: ${node.target.join(' ')} — ${node.failureSummary}`),
  )
}

const tab = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

for (const theme of ['light', 'dark'] as const) {
  for (const { width, height, label } of [
    { width: 390, height: 844, label: 'phone' },
    { width: 1280, height: 800, label: 'laptop' },
  ]) {
    test(`every screen meets WCAG 2.1 AA (${theme}, ${label})`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      // Without animations, so contrast is measured on the finished colors, not halfway through a tab's fade.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await serveSampleMenus(page)
      await page.addInitScript((picked) => localStorage.setItem('theme', picked), theme)
      await page.goto('/')
      const problems: string[] = []
      const check = async (screen: string) => problems.push(...(await problemsOn(page, screen)))

      await check('welcome')
      const welcome = page.getByRole('region', { name: 'Welcome' })
      await welcome.getByRole('button', { name: /^Halal/ }).first().click()
      await welcome.getByRole('button', { name: /^Start with/ }).click()

      await page.getByRole('button', { name: /Build my plate/ }).waitFor()
      await check('plan')
      await page.getByRole('button', { name: /Build my plate/ }).click()
      await check('pick your main')
      await page.getByRole('button', { name: /Surprise me/ }).click()
      await page.getByRole('button', { name: /^Protein\b/ }).click()
      await check('plate with Protein open')
      await page.getByRole('button', { name: '🍽️ I ate this plate' }).click()
      await check('plate logged')

      await tab(page, '📅 Ahead')
      await check('ahead')
      await tab(page, '📈 Log')
      await page.getByRole('button', { name: /^Edit how much/ }).first().click()
      await check('log with a portion open')
      await page.getByRole('button', { name: '＋ Add food from outside the halls' }).click()
      await check('add outside food')
      await tab(page, '🎯 Goals')
      await check('goals')
      await page.getByRole('radio', { name: 'I know my numbers' }).click()
      await check('goals, typed numbers')
      await page.getByRole('button', { name: 'Settings' }).click()
      await check('settings')
      await page.getByRole('button', { name: /tutorial/i }).first().click()
      await check('tutorial')

      expect(problems, problems.join('\n')).toEqual([])
    })
  }
}

/** Whether the page is wider than the screen, which means scrolling sideways to read it (WCAG 1.4.10 Reflow). */
const scrollsSideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

test('fits a 320 px screen without scrolling sideways, even with wider text spacing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await serveSampleMenus(page)
  await page.goto('/')
  const welcome = page.getByRole('region', { name: 'Welcome' })
  await welcome.getByRole('button', { name: /^Halal/ }).first().click()
  await welcome.getByRole('button', { name: /^Start with/ }).click()
  await page.getByRole('button', { name: /Build my plate/ }).click()
  await page.getByRole('button', { name: /Surprise me/ }).click()
  await page.getByRole('button', { name: /^Protein\b/ }).click()
  expect(await scrollsSideways(page)).toBe(false)

  // WCAG 1.4.12 Text Spacing: the spacing a reader might set for themselves must not push anything off screen.
  await page.addStyleTag({
    content:
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }' +
      ' p { margin-bottom: 2em !important; }',
  })
  expect(await scrollsSideways(page)).toBe(false)
  for (const name of ['📅 Ahead', '📈 Log', '🎯 Goals']) {
    await tab(page, name)
    expect(await scrollsSideways(page), name).toBe(false)
  }
})

test('every control on Plan shows where the keyboard focus is', async ({ page }) => {
  await serveSampleMenus(page)
  await page.goto('/')
  const welcome = page.getByRole('region', { name: 'Welcome' })
  await welcome.getByRole('button', { name: /^Halal/ }).first().click()
  await welcome.getByRole('button', { name: /^Start with/ }).click()
  await page.getByRole('button', { name: /Build my plate/ }).click()
  await page.getByRole('button', { name: /Surprise me/ }).click()
  const unmarked: string[] = []
  for (let press = 0; press < 40; press++) {
    await page.keyboard.press('Tab')
    // An outline or ring on the control, or on the Hall/Diet box around it (WCAG 2.4.7 Focus Visible).
    const missing = await page.evaluate(() => {
      const focused = document.activeElement as HTMLElement | null
      if (!focused || focused === document.body) return null
      const marked = (element: Element | null) => {
        if (!element) return false
        const style = getComputedStyle(element)
        return (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none'
      }
      return marked(focused) || marked(focused.closest('.top-bar-control')) ? null : focused.outerHTML.slice(0, 80)
    })
    if (missing) unmarked.push(missing)
  }
  expect(unmarked).toEqual([])
})
