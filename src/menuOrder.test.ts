import { describe, expect, it } from 'vitest'
import type { MenuItem, Verdict } from '../shared/menuTypes.ts'
import { ratingScore, sortStationDishes } from './menuOrder.ts'

function dish(name: string, verdict: Verdict = 'ok'): MenuItem {
  return { name, category: '', traits: [], nutrition: null, ingredients: null, verdict, reasons: [] }
}

const names = (items: MenuItem[]) => items.map((item) => item.name)

describe('ratingScore', () => {
  it('trusts many good ratings over one perfect one', () => {
    expect(ratingScore({ average: 4.6, count: 20 })).toBeGreaterThan(ratingScore({ average: 5, count: 1 }))
  })

  it('puts an unrated dish above one several people rated badly', () => {
    expect(ratingScore(undefined)).toBe(3)
    expect(ratingScore({ average: 2, count: 6 })).toBeLessThan(3)
  })
})

describe('sortStationDishes', () => {
  const summaries = {
    'Well Liked Curry': { average: 4.6, count: 8 },
    'Disliked Soup': { average: 1.8, count: 5 },
    'Liked Check Dish': { average: 5, count: 10 },
  }
  const station = [
    dish('Disliked Soup'),
    dish('Unrated Rice'),
    dish('Liked Check Dish', 'check'),
    dish('Well Liked Curry'),
    dish('Favorite Salad'),
  ]

  it('lists favorites, then dishes that fit from best rated down, then dishes to check', () => {
    expect(names(sortStationDishes(station, new Set(['Favorite Salad']), summaries, true))).toEqual([
      'Favorite Salad',
      'Well Liked Curry',
      'Unrated Rice',
      'Disliked Soup',
      'Liked Check Dish',
    ])
  })

  it("keeps the menu's own order when not sorting by rating", () => {
    expect(names(sortStationDishes(station, new Set(), summaries, false))).toEqual([
      'Disliked Soup',
      'Unrated Rice',
      'Well Liked Curry',
      'Favorite Salad',
      'Liked Check Dish',
    ])
  })
})
