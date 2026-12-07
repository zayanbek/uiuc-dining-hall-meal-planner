import { describe, expect, it } from 'vitest'
import type { HallId, Meal, MealMenu, MenuItem } from '../shared/menuTypes.ts'
import { canPopUpFavorites, countFavoritesThatFit, findFavoriteAlerts } from './favoriteAlerts.ts'

function item(name: string, verdict: MenuItem['verdict'] = 'ok'): MenuItem {
  return { name, category: '', traits: [], nutrition: null, ingredients: null, verdict, reasons: [] }
}

function menu(hall: HallId, meal: Meal, stations: Record<string, MenuItem[]>): MealMenu {
  return {
    hall,
    date: '2026-11-07',
    meal,
    stations: Object.entries(stations).map(([stationName, items]) => ({ stationName, items })),
  }
}

describe('findFavoriteAlerts', () => {
  const favorites = new Set(['Halal Chicken Tikka', 'Mango Lassi'])

  it('lists every hall and meal serving a favorite, earliest meal first', () => {
    const alerts = findFavoriteAlerts(
      [
        menu('isr', 'Dinner', { Fusion: [item('Halal Chicken Tikka')] }),
        menu('par', 'Lunch', { Grill: [item('Halal Chicken Tikka'), item('Fries')] }),
        menu('ike', 'Lunch', { Sweets: [item('Mango Lassi', 'check')] }),
      ],
      favorites,
    )
    expect(alerts).toEqual([
      {
        dishName: 'Halal Chicken Tikka',
        sightings: [
          { hall: 'par', meal: 'Lunch', stationName: 'Grill', verdict: 'ok' },
          { hall: 'isr', meal: 'Dinner', stationName: 'Fusion', verdict: 'ok' },
        ],
      },
      { dishName: 'Mango Lassi', sightings: [{ hall: 'ike', meal: 'Lunch', stationName: 'Sweets', verdict: 'check' }] },
    ])
  })

  it('counts a dish at two stations of one hall and meal once', () => {
    const alerts = findFavoriteAlerts(
      [menu('isr', 'Lunch', { Grill: [item('Mango Lassi')], Sweets: [item('Mango Lassi')] })],
      favorites,
    )
    expect(alerts[0].sightings).toHaveLength(1)
  })

  it('finds nothing when no favorite is served or nothing is starred', () => {
    const menus = [menu('isr', 'Lunch', { Grill: [item('Fries')] })]
    expect(findFavoriteAlerts(menus, favorites)).toEqual([])
    expect(findFavoriteAlerts([menu('isr', 'Lunch', { Grill: [item('Mango Lassi')] })], new Set())).toEqual([])
  })
})

describe('canPopUpFavorites', () => {
  const firstOpen = { popUpsOn: true, popUpState: 'not shown', welcomePending: false } as const

  it('lets the favorites slide out on a new visit, and stay out while open', () => {
    expect(canPopUpFavorites(firstOpen)).toBe(true)
    expect(canPopUpFavorites({ ...firstOpen, popUpState: 'open' })).toBe(true)
  })

  it('stays closed once closed (or Plan was left), when turned off, or while the welcome card asks for a diet', () => {
    expect(canPopUpFavorites({ ...firstOpen, popUpState: 'closed' })).toBe(false)
    expect(canPopUpFavorites({ ...firstOpen, popUpsOn: false })).toBe(false)
    expect(canPopUpFavorites({ ...firstOpen, welcomePending: true })).toBe(false)
  })
})

describe('countFavoritesThatFit', () => {
  const favorites = new Set(['Pork Carnitas', 'Mango Lassi'])

  it("doesn't count a favorite the diet rules out everywhere, so it alone never pops up", () => {
    const alerts = findFavoriteAlerts([menu('isr', 'Lunch', { Grill: [item('Pork Carnitas', 'avoid')] })], favorites)
    expect(alerts).toHaveLength(1)
    expect(countFavoritesThatFit(alerts)).toBe(0)
  })

  it('counts a favorite that fits at some hall, even if it is ruled out at another', () => {
    const alerts = findFavoriteAlerts(
      [
        menu('isr', 'Lunch', { Grill: [item('Pork Carnitas', 'avoid')] }),
        menu('par', 'Lunch', { Sweets: [item('Mango Lassi', 'check')] }),
      ],
      favorites,
    )
    expect(countFavoritesThatFit(alerts)).toBe(1)
  })
})
