import { describe, expect, it } from 'vitest'
import type { MenuItem } from '../../shared/menuTypes.ts'
import { makeLogEntryFromDishes } from '../mealLog.ts'
import { loggedEntryFor, type LoggedMyMeal } from './loggedMyMeal.ts'

function dish(name: string): MenuItem {
  return { name, category: '', traits: [], nutrition: null, ingredients: null, verdict: 'ok', reasons: [] }
}

const entry = makeLogEntryFromDishes('2026-11-15', 'Lunch', 'isr', [dish('Rice'), dish('Halal Chicken')], 'entry-1')
const logged: LoggedMyMeal = { entryId: 'entry-1', dishNames: ['Rice', 'Halal Chicken'] }

describe('loggedEntryFor', () => {
  it('still shows the meal as logged after a visit to another tab', () => {
    expect(loggedEntryFor(logged, ['Rice', 'Halal Chicken'], [entry])).toBe('entry-1')
  })

  it('treats the meal as new once a dish is added or removed', () => {
    expect(loggedEntryFor(logged, ['Rice', 'Halal Chicken', 'Salad'], [entry])).toBeNull()
    expect(loggedEntryFor(logged, ['Rice'], [entry])).toBeNull()
  })

  it('lets the meal be logged again once its entry was deleted from the log', () => {
    expect(loggedEntryFor(logged, ['Rice', 'Halal Chicken'], [])).toBeNull()
  })
})
