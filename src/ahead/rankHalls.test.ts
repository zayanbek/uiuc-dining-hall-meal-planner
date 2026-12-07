import { describe, expect, it } from 'vitest'
import type { MealMenu, MenuItem } from '../../shared/menuTypes.ts'
import { bestHall, scorePlate, seededRandom, summarizeHall } from './rankHalls.ts'
import { plateOptions, suggestPlate } from '../plate/suggestPlate.ts'

function dish(name: string, category: string, protein: number, traits: string[] = ['Vegan']): MenuItem {
  return {
    name,
    category,
    traits,
    verdict: 'ok',
    reasons: [],
    ingredients: 'INGREDIENTS',
    nutrition: {
      servingSize: '1 serving',
      calories: 150,
      proteinGrams: protein,
      carbsGrams: 15,
      fatGrams: 4,
      fiberGrams: 2,
    },
  }
}

function hall(items: MenuItem[]): MealMenu {
  return { hall: 'isr', date: '2026-10-26', meal: 'Dinner', stations: [{ stationName: 'Grillworks', items }] }
}

const proteinRich = hall([
  dish('Halal Butter Chicken', 'Entrees', 33, ['Halal']),
  dish('Basmati Rice', 'Starches', 4),
  dish('Green Beans', 'Vegetables', 2),
  dish('Herb Roasted Cauliflower', 'Vegetables', 2),
  dish('Fresh Pineapple', 'Fruits', 0),
])
const thin = hall([dish('Penne Pasta', 'Starches', 6), dish('Green Beans', 'Vegetables', 2)])
const preferences = { preferHalalMeat: true, proteinTargetGrams: 30, favorites: new Set<string>() }

describe('planning ahead', () => {
  it('gives the same numbers for the same seed, so a card does not change on every redraw', () => {
    const first = seededRandom('isr 2026-10-26 Dinner')
    const second = seededRandom('isr 2026-10-26 Dinner')
    expect([first(), first(), first()]).toEqual([second(), second(), second()])
    expect(seededRandom('par 2026-10-26 Dinner')()).not.toBe(seededRandom('isr 2026-10-26 Dinner')())
  })

  it('scores plates higher for reaching the protein target, covering the groups, and favorites', () => {
    const options = plateOptions(proteinRich)
    const plate = suggestPlate(options, true, () => 0, 30)
    const plain = scorePlate(plate, 30, new Set())
    expect(plain).toBe(100 + 4 * 10)
    expect(scorePlate(plate, 30, new Set(['Halal Butter Chicken']))).toBe(plain + 15)
    expect(scorePlate([], 30, new Set())).toBe(0)
  })

  it('summarizes a hall with its best plate, halal meat, and favorites served', () => {
    const summary = summarizeHall(proteinRich, { ...preferences, favorites: new Set(['Fresh Pineapple']) }, 'seed')
    expect(summary.bestPlate.map((slot) => slot.option.item.name)).toContain('Halal Butter Chicken')
    expect(summary.hasHalalMeat).toBe(true)
    expect(summary.favoritesServed).toEqual(['Fresh Pineapple'])
    expect(summary.okCount).toBe(5)
  })

  it('picks the hall whose plate gets closest to the target', () => {
    const summaries = [
      { id: 'lar', summary: summarizeHall(thin, preferences, 'lar') },
      { id: 'isr', summary: summarizeHall(proteinRich, preferences, 'isr') },
    ]
    expect(bestHall(summaries)).toBe('isr')
    expect(bestHall([{ id: 'ike', summary: summarizeHall(hall([]), preferences, 'ike') }])).toBeNull()
  })
})
