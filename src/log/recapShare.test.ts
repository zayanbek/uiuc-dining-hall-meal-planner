import { describe, expect, it } from 'vitest'
import { shareContent } from './recapShare.ts'
import type { WeekRecap } from './weekRecap.ts'

const recap: WeekRecap = {
  week: { start: '2026-11-02', end: '2026-11-08' },
  mealCount: 6,
  hallCount: 3,
  topHall: { hall: 'isr', mealCount: 4 },
  daysLogged: 4,
  averageProteinGrams: 54,
  averageCalories: 1008,
  proteinTargetDays: 0,
  lovedNewDishes: ['Dal', 'Falafel Wrap', 'Naan', 'Tikka', 'Tofu Bowl', 'Upma'],
}

describe('the shared picture of the week', () => {
  it('has the same stats as the slides, in order', () => {
    const content = shareContent(recap, 90)
    expect(content.dates).toMatch(/2.*8/)
    expect(content.stats).toEqual([
      { value: '6', label: 'meals at 3 dining halls' },
      { value: 'ISR', label: 'go-to hall · 4 of 6 meals' },
      { value: '54 g', label: 'protein a day · 90 g target on 0 of 7 days' },
      { value: (1008).toLocaleString(), label: 'calories a day · 4 days logged' },
    ])
  })

  it('names up to 4 loved dishes and counts the rest', () => {
    const content = shareContent(recap, 90)
    expect(content.lovedDishes).toEqual(['Dal', 'Falafel Wrap', 'Naan', 'Tikka'])
    expect(content.moreLovedDishes).toBe(2)
  })

  it('leaves out the go-to hall when every meal was at one hall', () => {
    const content = shareContent({ ...recap, mealCount: 1, hallCount: 1, topHall: { hall: 'par', mealCount: 1 } }, 90)
    expect(content.stats[0]).toEqual({ value: '1', label: 'meal, all at PAR' })
    expect(content.stats.map((stat) => stat.label)).not.toContain('go-to hall · 1 of 1 meals')
    expect(content.stats).toHaveLength(3)
  })
})
