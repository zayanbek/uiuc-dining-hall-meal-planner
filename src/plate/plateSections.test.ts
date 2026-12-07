import { describe, expect, it } from 'vitest'
import { PLATE_SECTIONS, plateGradient } from './plateSections.ts'

describe('PLATE_SECTIONS', () => {
  it('covers the whole plate, with grains and vegetables larger than protein and fruit', () => {
    expect(PLATE_SECTIONS[0].startDegrees).toBe(0)
    expect(PLATE_SECTIONS.at(-1)?.endDegrees).toBeCloseTo(360)
    const size = (group: string) => {
      const section = PLATE_SECTIONS.find((candidate) => candidate.group === group)!
      return section.endDegrees - section.startDegrees
    }
    expect(size('grain')).toBeGreaterThan(size('protein'))
    expect(size('vegetable')).toBeGreaterThan(size('fruit'))
  })

  it('puts grains at the top right and fruit at the top left, like MyPlate', () => {
    const grain = PLATE_SECTIONS.find((section) => section.group === 'grain')!
    const fruit = PLATE_SECTIONS.find((section) => section.group === 'fruit')!
    expect(grain.labelLeftPercent).toBeGreaterThan(50)
    expect(grain.labelTopPercent).toBeLessThan(50)
    expect(fruit.labelLeftPercent).toBeLessThan(50)
    expect(fruit.labelTopPercent).toBeLessThan(50)
  })

  it('keeps each label clear of the vertical line through the middle of the plate', () => {
    // The narrow sections (protein, fruit) are the ones whose text used to run over this line.
    for (const section of PLATE_SECTIONS) {
      const halfWidth = section.labelWidthPercent / 2
      expect(Math.abs(section.labelLeftPercent - 50)).toBeGreaterThan(halfWidth)
    }
  })

  it('builds a gradient with one color band per section', () => {
    const gradient = plateGradient((section) => `var(--${section.group})`)
    for (const group of ['grain', 'protein', 'vegetable', 'fruit']) expect(gradient).toContain(`var(--${group})`)
  })
})
