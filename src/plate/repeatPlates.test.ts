import { describe, expect, it } from 'vitest'
import type { MenuItem } from '../../shared/menuTypes.ts'
import type { LogEntry } from '../mealLog.ts'
import type { FoodGroup } from './foodGroups.ts'
import { repeatablePlates } from './repeatPlates.ts'
import type { PlateOption } from './suggestPlate.ts'

function option(name: string, group: FoodGroup): PlateOption {
  const item: MenuItem = { name, category: '', traits: [], nutrition: null, ingredients: null, verdict: 'ok', reasons: [] }
  return { item, group, stations: ['Grillworks'] }
}

function logged(id: string, date: string, dishNames: string[]): LogEntry {
  return {
    id,
    date,
    meal: 'Dinner',
    hall: 'isr',
    dishes: dishNames.map((name) => ({ name, calories: 100, proteinGrams: 10 })),
    totals: { calories: 100 * dishNames.length, proteinGrams: 10 * dishNames.length, carbsGrams: 0, fiberGrams: 0 },
  }
}

// Today's menu: everything below is served and fits the diet, except what each test leaves out.
const todaysOptions = [
  option('Halal Chicken', 'protein'),
  option('Jasmine Rice', 'grain'),
  option('Broccoli', 'vegetable'),
  option('Brown Rice', 'grain'),
  option('Chocolate Sauce', 'extra'),
]

describe('repeatablePlates', () => {
  it('offers a past plate whose rated dishes all got 4 stars or more, built from today’s dishes', () => {
    const log = [logged('a', '2026-11-05', ['Halal Chicken', 'Jasmine Rice', 'Broccoli'])]
    const plates = repeatablePlates(log, { 'Halal Chicken': 5, 'Jasmine Rice': 4 }, todaysOptions)
    expect(plates).toHaveLength(1)
    expect(plates[0].slots.map((slot) => [slot.group, slot.option.item.name])).toEqual([
      ['protein', 'Halal Chicken'],
      ['grain', 'Jasmine Rice'],
      ['vegetable', 'Broccoli'],
    ])
  })

  it('brings a past plate back with the portions that were eaten', () => {
    const entry = logged('a', '2026-11-05', ['Halal Chicken', 'Jasmine Rice'])
    entry.dishes[0].servings = 2
    const [plate] = repeatablePlates([entry], { 'Halal Chicken': 5 }, todaysOptions)
    expect(plate.slots.map((slot) => slot.servings)).toEqual([2, undefined])
  })

  it('skips plates with a low-rated dish or with no ratings at all', () => {
    const log = [logged('a', '2026-11-05', ['Halal Chicken', 'Jasmine Rice']), logged('b', '2026-11-04', ['Broccoli'])]
    expect(repeatablePlates(log, { 'Halal Chicken': 5, 'Jasmine Rice': 3 }, todaysOptions)).toEqual([])
  })

  it('skips plates with a dish not on today’s menu', () => {
    const log = [logged('a', '2026-11-05', ['Halal Chicken', 'Garlic Naan'])]
    expect(repeatablePlates(log, { 'Halal Chicken': 5 }, todaysOptions)).toEqual([])
  })

  // Regression: a sandwich plate with BBQ sauce was never offered, because sauces were left out.
  it('offers plates with a sauce, keeping the sauce as an extra', () => {
    const log = [logged('a', '2026-11-05', ['Halal Chicken', 'Chocolate Sauce'])]
    const plates = repeatablePlates(log, { 'Halal Chicken': 5, 'Chocolate Sauce': 5 }, todaysOptions)
    expect(plates[0].slots.map((slot) => slot.group)).toEqual(['protein', 'extra'])
  })

  it('offers the same set of dishes once, newest first, at most three plates', () => {
    const ratings = { 'Halal Chicken': 5 }
    const log = [
      logged('old', '2026-11-01', ['Jasmine Rice', 'Halal Chicken']),
      logged('new', '2026-11-06', ['Halal Chicken', 'Jasmine Rice']),
      logged('c', '2026-11-05', ['Halal Chicken']),
      logged('d', '2026-11-04', ['Halal Chicken', 'Broccoli']),
      logged('e', '2026-11-03', ['Halal Chicken', 'Brown Rice']),
    ]
    expect(repeatablePlates(log, ratings, todaysOptions).map((plate) => plate.entry.id)).toEqual(['new', 'c', 'd'])
  })
})
