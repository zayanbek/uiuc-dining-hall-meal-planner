import { describe, expect, it } from 'vitest'
import type { HallId, Meal } from '../../shared/menuTypes.ts'
import type { LogEntry } from '../mealLog.ts'
import { buildWeekRecap, isSunday, recapWeek } from './weekRecap.ts'

let nextId = 0
function plate(date: string, meal: Meal, hall: HallId, dishes: string[], calories: number, protein: number): LogEntry {
  nextId += 1
  return {
    id: String(nextId),
    date,
    meal,
    hall,
    dishes: dishes.map((name) => ({ name, calories: null, proteinGrams: null })),
    totals: { calories, proteinGrams: protein, carbsGrams: 0, fiberGrams: 0 },
  }
}

// Monday Nov 2 to Sunday Nov 8, 2026.
const WEEK = { start: '2026-11-02', end: '2026-11-08' }

describe('which week the recap covers', () => {
  it('is the week ending today on a Sunday', () => {
    expect(isSunday('2026-11-08')).toBe(true)
    expect(recapWeek('2026-11-08')).toEqual(WEEK)
  })

  it('is last week on any other day', () => {
    expect(isSunday('2026-11-09')).toBe(false)
    expect(recapWeek('2026-11-09')).toEqual(WEEK)
    expect(recapWeek('2026-11-14')).toEqual(WEEK)
  })
})

describe('the week recap', () => {
  const entries = [
    plate('2026-10-30', 'Lunch', 'isr', ['Naan'], 600, 20), // the week before
    plate('2026-11-02', 'Lunch', 'isr', ['Naan', 'Chicken Tikka'], 800, 40),
    plate('2026-11-02', 'Dinner', 'isr', ['Dal'], 700, 50),
    plate('2026-11-04', 'Lunch', 'par', ['Tofu Bowl'], 900, 30),
    plate('2026-11-08', 'Dinner', 'ike', ['Chicken Tikka'], 500, 20),
    plate('2026-11-09', 'Lunch', 'lar', ['Pizza'], 1000, 10), // the week after
  ]

  it('counts only that week, Monday to Sunday', () => {
    const recap = buildWeekRecap(entries, WEEK, 90, {})!
    expect(recap.mealCount).toBe(4)
    expect(recap.daysLogged).toBe(3)
    expect(recap.hallCount).toBe(3)
    expect(recap.topHall).toEqual({ hall: 'isr', mealCount: 2 })
  })

  it('averages over the days something was logged, and counts days that reached the protein target', () => {
    const recap = buildWeekRecap(entries, WEEK, 90, {})!
    // Days: Nov 2 = 1500 cal / 90 g, Nov 4 = 900 / 30, Nov 8 = 500 / 20.
    expect(recap.averageCalories).toBe(967)
    expect(recap.averageProteinGrams).toBe(47)
    expect(recap.proteinTargetDays).toBe(1)
  })

  it('names new dishes rated 5★, leaving out ones eaten before and ones rated lower', () => {
    const ratings = { 'Chicken Tikka': 5, Naan: 5, Dal: 4, 'Tofu Bowl': 5 }
    expect(buildWeekRecap(entries, WEEK, 90, ratings)!.lovedNewDishes).toEqual(['Chicken Tikka', 'Tofu Bowl'])
  })

  it('is null for a week with nothing logged', () => {
    expect(buildWeekRecap(entries, { start: '2026-10-19', end: '2026-10-25' }, 90, {})).toBeNull()
  })
})

describe('outside food in the week recap', () => {
  const snack: LogEntry = {
    id: 'snack',
    date: '2026-11-02',
    meal: 'Snack',
    hall: 'outside',
    dishes: [{ name: 'Protein bar', calories: 200, proteinGrams: 20 }],
    totals: { calories: 200, proteinGrams: 20, carbsGrams: 0, fiberGrams: 0 },
  }

  it('counts in the averages but not as a dining hall meal', () => {
    const recap = buildWeekRecap([plate('2026-11-02', 'Lunch', 'isr', ['Naan'], 800, 40), snack], WEEK, 100, {})
    expect(recap).toMatchObject({ mealCount: 1, hallCount: 1, averageCalories: 1000, averageProteinGrams: 60 })
  })

  it('makes no recap on its own', () => {
    expect(buildWeekRecap([snack], WEEK, 100, {})).toBeNull()
  })
})
