import { describe, expect, it } from 'vitest'
import type { Meal } from '../../shared/menuTypes.ts'
import type { LogEntry } from '../mealLog.ts'
import { caloriesLeftNote, plateTargetFor, proteinLeftNote } from './dayTarget.ts'

function logged(meal: Meal, proteinGrams: number, calories = 500, date = '2026-10-25'): LogEntry {
  return {
    id: `${date} ${meal}`,
    date,
    meal,
    hall: 'isr',
    dishes: [],
    totals: { calories, proteinGrams, carbsGrams: 0, fiberGrams: 0 },
  }
}

const goals = { dailyProteinGrams: 128, perPlateProteinGrams: 43, dailyCalories: 2820 }

describe('plateTargetFor', () => {
  it('uses the usual per-plate target when no other meal is logged today', () => {
    expect(plateTargetFor([logged('Lunch', 60, 500, '2026-10-24')], '2026-10-25', 'Lunch', goals)).toEqual({
      proteinGrams: 43,
      proteinLeft: null,
      mealsLeft: 2,
      dailyProteinGrams: 128,
      caloriesLeft: 2820,
      otherDay: null,
    })
  })

  it('aims higher after a low-protein breakfast, sharing what is left with dinner', () => {
    const target = plateTargetFor([logged('Breakfast', 10, 400)], '2026-10-25', 'Lunch', goals)
    expect(target).toMatchObject({ proteinGrams: 59, proteinLeft: 118, mealsLeft: 2, caloriesLeft: 2420 })
  })

  it('gives dinner everything that is left', () => {
    const entries = [logged('Breakfast', 10), logged('Lunch', 40)]
    expect(plateTargetFor(entries, '2026-10-25', 'Dinner', goals)).toMatchObject({ proteinGrams: 78, mealsLeft: 1 })
  })

  it("does not count this meal's own logged plate, so logging it does not move its target", () => {
    const before = plateTargetFor([logged('Breakfast', 10)], '2026-10-25', 'Lunch', goals)
    const after = plateTargetFor([logged('Breakfast', 10), logged('Lunch', 59)], '2026-10-25', 'Lunch', goals)
    expect(after).toEqual(before)
  })

  it('stops asking for protein once the day is covered', () => {
    const target = plateTargetFor([logged('Breakfast', 70), logged('Lunch', 70)], '2026-10-25', 'Dinner', goals)
    expect(target.proteinGrams).toBe(0)
    expect(proteinLeftNote(target, 20, false)).toBe("You've reached today's 128 g protein target.")
  })

  it('leaves calories out without a calorie target', () => {
    const noCalories = { ...goals, dailyCalories: null }
    expect(plateTargetFor([logged('Breakfast', 10)], '2026-10-25', 'Lunch', noCalories).caloriesLeft).toBeNull()
  })
})

describe('proteinLeftNote', () => {
  // Breakfast and lunch logged with 92 g of 128, so dinner aims for the 36 g left.
  const dinner = plateTargetFor([logged('Breakfast', 50), logged('Lunch', 42)], '2026-10-25', 'Dinner', goals)

  it("says what is left after a plate that's short, before it's logged", () => {
    expect(proteinLeftNote(dinner, 19, false)).toBe(
      'Aiming for 36 g protein. This plate has 19 g: 17 g left today after this plate.',
    )
  })

  it('keeps the same number once the plate is logged, without "after this plate"', () => {
    expect(proteinLeftNote(dinner, 19, true)).toBe('17 g protein left today.')
  })

  it('says a plate that reaches what is left covers it, logged or not', () => {
    expect(proteinLeftNote(dinner, 40, false)).toBe('This plate covers the 36 g left today ✓')
    expect(proteinLeftNote(dinner, 36, true)).toBe('This plate covers the 36 g left today ✓')
  })

  it('explains the share when later meals are still to come', () => {
    const lunch = plateTargetFor([logged('Breakfast', 10)], '2026-10-25', 'Lunch', goals)
    expect(proteinLeftNote(lunch, 40, false)).toBe(
      'Aiming for 59 g protein (118 g left today over 2 meals). This plate has 40 g: 78 g left today after this plate.',
    )
  })

  it('is left out for the usual target, when no other meal is logged', () => {
    expect(proteinLeftNote(plateTargetFor([], '2026-10-25', 'Lunch', goals), 19, false)).toBeNull()
  })

  it('names the day for a plate planned for another day', () => {
    const target = plateTargetFor([logged('Breakfast', 10, 400)], '2026-10-25', 'Lunch', goals, 'Sun 25')
    expect(proteinLeftNote(target, 40, true)).toBe('78 g protein left on Sun 25.')
    expect(caloriesLeftNote(target, 600, false)).toBe('1,820 left on Sun 25 after this plate')
  })
})

describe('caloriesLeftNote', () => {
  const target = { caloriesLeft: 2700, otherDay: null }

  it("counts this plate before it's logged, and says so", () => {
    expect(caloriesLeftNote(target, 610, false)).toBe('2,090 left today after this plate')
  })

  it('keeps the same number once the plate is logged, without "after this plate"', () => {
    expect(caloriesLeftNote(target, 610, true)).toBe('2,090 left today')
  })

  it('never goes below zero, and is left out without a calorie target', () => {
    expect(caloriesLeftNote({ ...target, caloriesLeft: 300 }, 610, true)).toBe('0 left today')
    expect(caloriesLeftNote({ ...target, caloriesLeft: null }, 610, false)).toBeNull()
  })
})
