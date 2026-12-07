import { describe, expect, it } from 'vitest'
import { TABS } from './tabs.ts'
import { TUTORIAL_SECTIONS } from './tutorialSections.ts'

describe('tutorial sections', () => {
  it('explain every tab, so a new tab is not left out of the tutorial', () => {
    const explainedTabs = new Set(TUTORIAL_SECTIONS.flatMap((section) => ('tab' in section ? [section.tab] : [])))
    for (const tab of TABS) expect(explainedTabs, `no tutorial section for ${tab.label}`).toContain(tab.id)
  })

  it('have unique ids, so each heading labels exactly one section', () => {
    const ids = TUTORIAL_SECTIONS.map((section) => section.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
