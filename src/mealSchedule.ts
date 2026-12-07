// Picks the meal to show from the time on the phone, based on when Zayan eats:
// lunch at 11 and dinner at 6. A meal stays on screen for an hour after its time.

import type { Meal } from '../shared/menuTypes.ts'

export interface MealChoice {
  date: string // YYYY-MM-DD in the phone's own time zone
  meal: Meal
}

const SWITCH_TIMES: { untilHour: number; meal: Meal }[] = [
  { untilHour: 9, meal: 'Breakfast' },
  { untilHour: 12, meal: 'Lunch' },
  { untilHour: 19, meal: 'Dinner' },
]

export function toDateString(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const date = String(day.getDate()).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${date}`
}

/** Today's meals that are still on: the same cut-off times as nextMeal, so at 2 pm only dinner is left. */
export function mealsLeftToday(now: Date): Meal[] {
  return SWITCH_TIMES.filter(({ untilHour }) => now.getHours() < untilHour).map(({ meal }) => meal)
}

export function nextMeal(now: Date): MealChoice {
  const upcoming = SWITCH_TIMES.find(({ untilHour }) => now.getHours() < untilHour)
  if (upcoming) return { date: toDateString(now), meal: upcoming.meal }
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return { date: toDateString(tomorrow), meal: 'Breakfast' }
}

/** The day on the phone and its meals still on, as App shows them. */
export interface Clock {
  today: string
  mealsLeft: Meal[]
}

export function clockAt(now: Date): Clock {
  return { today: toDateString(now), mealsLeft: mealsLeftToday(now) }
}

/**
 * The clock to show when the app comes back to the screen (a home-screen app is resumed, not restarted), and
 * whether it is a new day, which starts Plan over like a fresh launch. The same clock when nothing changed.
 */
export function clockOnReturn(shown: Clock, now: Date): { clock: Clock; newDay: boolean } {
  const latest = clockAt(now)
  const sameMeals = latest.mealsLeft.join() === shown.mealsLeft.join()
  if (latest.today === shown.today && sameMeals) return { clock: shown, newDay: false }
  return { clock: latest, newDay: latest.today !== shown.today }
}
