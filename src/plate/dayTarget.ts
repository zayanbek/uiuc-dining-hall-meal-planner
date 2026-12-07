// How much protein this plate should aim for, given what was already logged that day, and what is left of the
// day's protein and calories once this plate is eaten.

import { MEALS, type Meal } from '../../shared/menuTypes.ts'
import type { LogEntry } from '../mealLog.ts'

export interface PlateTarget {
  /** The protein this plate aims for. */
  proteinGrams: number
  /** Protein left for that day before this meal, or null when no other meal is logged (the usual target). */
  proteinLeft: number | null
  /** This meal and the later meals not logged yet, which share what is left. */
  mealsLeft: number
  dailyProteinGrams: number
  /** Calories left for that day before this meal, or null without a calorie target. */
  caloriesLeft: number | null
  /** The plate's day as shown to the viewer, like "Mon 16", or null when it is today. */
  otherDay: string | null
}

interface DayGoals {
  dailyProteinGrams: number
  perPlateProteinGrams: number
  dailyCalories: number | null
}

/**
 * The plate's protein target for one meal. Only other meals' logged plates count, so logging this
 * plate does not move its own target; this meal and any later unlogged meals share what is left.
 */
export function plateTargetFor(
  entries: LogEntry[],
  date: string,
  meal: Meal,
  goals: DayGoals,
  otherDay: string | null = null,
): PlateTarget {
  const otherMeals = entries.filter((entry) => entry.date === date && entry.meal !== meal)
  const eatenProtein = otherMeals.reduce((total, entry) => total + entry.totals.proteinGrams, 0)
  const eatenCalories = otherMeals.reduce((total, entry) => total + entry.totals.calories, 0)
  const caloriesLeft = goals.dailyCalories === null ? null : Math.max(0, goals.dailyCalories - eatenCalories)
  const loggedMeals = new Set(otherMeals.map((entry) => entry.meal))
  const mealsLeft = MEALS.slice(MEALS.indexOf(meal)).filter((later) => later === meal || !loggedMeals.has(later)).length
  const day = { mealsLeft, dailyProteinGrams: goals.dailyProteinGrams, caloriesLeft, otherDay }

  if (otherMeals.length === 0) return { ...day, proteinGrams: goals.perPlateProteinGrams, proteinLeft: null }

  const proteinLeft = Math.max(0, goals.dailyProteinGrams - eatenProtein)
  return { ...day, proteinGrams: Math.min(proteinLeft, Math.round(proteinLeft / mealsLeft)), proteinLeft }
}

const leftThatDay = (otherDay: string | null) => (otherDay === null ? 'left today' : `left on ${otherDay}`)

/**
 * What is left of the day's protein once this plate is eaten, like "Aiming for 36 g protein. This plate has 19 g:
 * 17 g left today after this plate."; just "17 g protein left today." once it is logged. Null for the usual
 * per-plate target, when no other meal is logged that day.
 */
export function proteinLeftNote(target: PlateTarget, plateProtein: number, logged: boolean): string | null {
  const { proteinLeft, proteinGrams, mealsLeft, otherDay } = target
  if (proteinLeft === null) return null
  if (proteinLeft === 0) {
    const whose = otherDay === null ? "today's" : `${otherDay}'s`
    return `You've reached ${whose} ${target.dailyProteinGrams} g protein target.`
  }
  const left = leftThatDay(otherDay)
  const afterPlate = Math.max(0, proteinLeft - plateProtein)
  if (afterPlate === 0) return `This plate covers the ${proteinLeft} g ${left} ✓`
  if (logged) return `${afterPlate} g protein ${left}.`
  const aiming =
    mealsLeft === 1
      ? `Aiming for ${proteinGrams} g protein.`
      : `Aiming for ${proteinGrams} g protein (${proteinLeft} g ${left} over ${mealsLeft} meals).`
  return `${aiming} This plate has ${plateProtein} g: ${afterPlate} g ${left} after this plate.`
}

/**
 * What is left of the day's calories once this plate is eaten: "2,090 left today after this plate", or just
 * "2,090 left today" once it is logged. Null without a calorie target.
 */
export function caloriesLeftNote(
  { caloriesLeft, otherDay }: Pick<PlateTarget, 'caloriesLeft' | 'otherDay'>,
  plateCalories: number,
  logged: boolean,
): string | null {
  if (caloriesLeft === null) return null
  const afterPlate = Math.max(0, caloriesLeft - plateCalories)
  return `${afterPlate.toLocaleString()} ${leftThatDay(otherDay)}${logged ? '' : ' after this plate'}`
}
