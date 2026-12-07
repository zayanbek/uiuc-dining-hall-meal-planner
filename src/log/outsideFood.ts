// Food from outside the dining halls: checking what was typed on Log, and the foods saved on this device to add
// again with one tap.

import type { Meal } from '../../shared/menuTypes.ts'
import type { LogMeal, OutsideFood } from '../mealLog.ts'

/** The form keeps exactly what was typed, so a half-typed number is not thrown away. */
export interface OutsideFoodForm {
  name: string
  calories: string
  protein: string
  carbs: string
  fiber: string
}

export type OutsideFoodErrors = Partial<Record<keyof OutsideFoodForm, string>>

export const EMPTY_OUTSIDE_FOOD_FORM: OutsideFoodForm = { name: '', calories: '', protein: '', carbs: '', fiber: '' }

export const MAX_FOOD_NAME_LENGTH = 60

/** Highest number accepted for one serving; anything above is almost surely a typo. */
const LIMITS = { calories: 3000, protein: 300, carbs: 500, fiber: 100 } as const

/**
 * A whole number from what was typed (decimals round), or an error. Blank is null, so the caller decides whether
 * the field is optional.
 */
function parseAmount(typed: string, max: number, what: string): { value: number | null; error?: string } {
  const trimmed = typed.trim()
  if (trimmed === '') return { value: null }
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) return { value: null, error: `Type ${what} as a number, like 20.` }
  if (value > max) return { value: null, error: `That's more than ${max.toLocaleString()} ${what}; check the number.` }
  return { value: Math.round(value) }
}

/** The food the form describes, or a message for each field that is not right yet. */
export function outsideFoodFromForm(form: OutsideFoodForm): { food: OutsideFood | null; errors: OutsideFoodErrors } {
  const errors: OutsideFoodErrors = {}
  const name = form.name.trim()
  if (name === '') errors.name = 'Type what you ate, like "Protein bar".'
  else if (name.length > MAX_FOOD_NAME_LENGTH) errors.name = `Keep the name under ${MAX_FOOD_NAME_LENGTH} letters.`

  const calories = parseAmount(form.calories, LIMITS.calories, 'calories')
  const protein = parseAmount(form.protein, LIMITS.protein, 'grams of protein')
  const carbs = parseAmount(form.carbs, LIMITS.carbs, 'grams of carbs')
  const fiber = parseAmount(form.fiber, LIMITS.fiber, 'grams of fiber')
  if (calories.error) errors.calories = calories.error
  else if (calories.value === null) errors.calories = 'Type the calories, from the label or a guess.'
  if (protein.error) errors.protein = protein.error
  else if (protein.value === null) errors.protein = 'Type the protein in grams; 0 is fine.'
  if (carbs.error) errors.carbs = carbs.error
  if (fiber.error) errors.fiber = fiber.error

  if (Object.keys(errors).length > 0 || calories.value === null || protein.value === null) return { food: null, errors }
  return {
    food: {
      name,
      calories: calories.value,
      proteinGrams: protein.value,
      carbsGrams: carbs.value,
      fiberGrams: fiber.value,
    },
    errors,
  }
}

/** The meal outside food is added to by default: the next of today's meals still on, or a snack after dinner. */
export function mealForOutsideFood(mealsLeftToday: Meal[]): LogMeal {
  return mealsLeftToday[0] ?? 'Snack'
}

/** "200 cal · 20 g protein", with carbs and fiber when they were typed. */
export function outsideFoodDetail(food: OutsideFood): string {
  const parts = [`${food.calories.toLocaleString()} cal`, `${food.proteinGrams} g protein`]
  if (food.carbsGrams !== null) parts.push(`${food.carbsGrams} g carbs`)
  if (food.fiberGrams !== null) parts.push(`${food.fiberGrams} g fiber`)
  return parts.join(' · ')
}

// Saved foods: every food added from the form is remembered, newest first, one per name.

const STORAGE_KEY = 'savedFoods'

/** At most this many saved foods are kept; the oldest drops off. */
export const MAX_SAVED_FOODS = 20

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

function isOutsideFood(value: unknown): value is OutsideFood {
  if (typeof value !== 'object' || value === null) return false
  const food = value as Record<string, unknown>
  return (
    typeof food.name === 'string' &&
    food.name.trim() !== '' &&
    isAmount(food.calories) &&
    isAmount(food.proteinGrams) &&
    (food.carbsGrams === null || isAmount(food.carbsGrams)) &&
    (food.fiberGrams === null || isAmount(food.fiberGrams))
  )
}

/** The saved foods, keeping only complete ones, so one bad entry cannot break Log. */
export function parseSavedFoods(saved: string | null): OutsideFood[] {
  try {
    const parsed: unknown = JSON.parse(saved ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isOutsideFood).slice(0, MAX_SAVED_FOODS) : []
  } catch {
    return []
  }
}

export function loadSavedFoods(): OutsideFood[] {
  try {
    return parseSavedFoods(localStorage.getItem(STORAGE_KEY))
  } catch {
    return []
  }
}

export function saveSavedFoods(foods: OutsideFood[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(foods))
  } catch {
    // Not remembering is fine; the food is still in the log.
  }
}

/** The saved foods with this one first; a saved food with the same name is replaced by the new numbers. */
export function rememberFood(foods: OutsideFood[], food: OutsideFood): OutsideFood[] {
  return [food, ...foods.filter((other) => !sameName(other.name, food.name))].slice(0, MAX_SAVED_FOODS)
}

export function forgetFood(foods: OutsideFood[], name: string): OutsideFood[] {
  return foods.filter((food) => !sameName(food.name, name))
}
