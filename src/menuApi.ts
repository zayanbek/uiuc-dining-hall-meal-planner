// Loads one meal's dishes at one hall from the app's own /api/menu endpoint.

import type { HallId, HallMeal } from '../shared/menuTypes.ts'
import type { MealChoice } from './mealSchedule.ts'

export async function fetchMenu(hall: HallId, choice: MealChoice, signal: AbortSignal): Promise<HallMeal> {
  const query = new URLSearchParams({ hall, date: choice.date, meal: choice.meal })
  const response = await fetch(`/api/menu?${query}`, { signal })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error ?? `The server answered ${response.status}`)
  return body as HallMeal
}
