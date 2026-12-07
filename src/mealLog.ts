// The meal log: plates the viewer said they ate, and food from outside the dining halls, saved on this device.

import { DINING_HALLS, findHall, MEALS, type HallId, type Meal, type MenuItem } from '../shared/menuTypes.ts'
import { addDays } from './dateLabels.ts'
import { toDateString } from './mealSchedule.ts'
import type { PlateSlot, PlateTotals } from './plate/suggestPlate.ts'
import { dishTotals, PROTEIN_TARGET_GRAMS } from './plate/suggestPlate.ts'

/** The protein goal for a whole day: the per-plate target for each of three meals. */
export const DAILY_PROTEIN_TARGET_GRAMS = PROTEIN_TARGET_GRAMS * MEALS.length

/** One day's totals; the nutrient values are null on days with nothing logged. */
export interface DayTotals {
  date: string
  mealsLogged: number
  calories: number | null
  proteinGrams: number | null
  carbsGrams: number | null
  fiberGrams: number | null
}

/** One serving's nutrition; a value is null when the label didn't give it. */
export interface ServingNutrition {
  calories: number | null
  proteinGrams: number | null
  carbsGrams: number | null
  fiberGrams: number | null
}

export interface LoggedDish {
  name: string
  /** For the servings eaten, not one serving. */
  calories: number | null
  proteinGrams: number | null
  /** How many servings were eaten; one when not set (entries logged before portions could be picked). */
  servings?: number
  /** One serving's nutrition, so the portion can be changed on Log; missing on entries logged before 2026-12-02. */
  perServing?: ServingNutrition
}

/** Meals a log entry can be for: the dining halls' three, and a snack for food from outside the halls. */
export const LOG_MEALS = [...MEALS, 'Snack'] as const
export type LogMeal = (typeof LOG_MEALS)[number]

/** Where food from outside the dining halls was eaten, in place of a hall. */
export const OUTSIDE = 'outside'
export type LogPlace = HallId | typeof OUTSIDE

export interface LogEntry {
  id: string
  /** The date of the meal (YYYY-MM-DD), not when the button was tapped. */
  date: string
  meal: LogMeal
  hall: LogPlace
  dishes: LoggedDish[]
  totals: PlateTotals
}

const STORAGE_KEY = 'mealLog'

/** "ISR", or "Outside" for food from outside the dining halls. */
export function placeName(place: LogPlace): string {
  return place === OUTSIDE ? 'Outside' : (findHall(place)?.shortName ?? place)
}

/** One food from outside the dining halls, as typed on Log: one serving's nutrition, carbs and fiber optional. */
export interface OutsideFood {
  name: string
  calories: number
  proteinGrams: number
  carbsGrams: number | null
  fiberGrams: number | null
}

/** A log entry for one serving of a food from outside the dining halls; carbs and fiber left blank count as 0. */
export function makeOutsideFoodEntry(date: string, meal: LogMeal, food: OutsideFood, id: string): LogEntry {
  const { name, ...perServing } = food
  return {
    id,
    date,
    meal,
    hall: OUTSIDE,
    dishes: [{ name, calories: food.calories, proteinGrams: food.proteinGrams, perServing }],
    totals: {
      calories: food.calories,
      proteinGrams: food.proteinGrams,
      carbsGrams: food.carbsGrams ?? 0,
      fiberGrams: food.fiberGrams ?? 0,
    },
  }
}

export function makeLogEntry(date: string, meal: Meal, hall: HallId, slots: PlateSlot[], id: string): LogEntry {
  return makeLogEntryFromDishes(
    date,
    meal,
    hall,
    slots.map((slot) => slot.option.item),
    id,
    slots.map((slot) => slot.servings ?? 1),
  )
}

/**
 * A log entry for any list of dishes, such as a meal the viewer picked dish by dish, each times its number of
 * servings (one when not given).
 */
export function makeLogEntryFromDishes(
  date: string,
  meal: Meal,
  hall: HallId,
  items: MenuItem[],
  id: string,
  servings: number[] = [],
): LogEntry {
  return {
    id,
    date,
    meal,
    hall,
    dishes: items.map((item, index) => {
      const times = servings[index] ?? 1
      const perServing: ServingNutrition = {
        calories: item.nutrition?.calories ?? null,
        proteinGrams: item.nutrition?.proteinGrams ?? null,
        carbsGrams: item.nutrition?.carbsGrams ?? null,
        fiberGrams: item.nutrition?.fiberGrams ?? null,
      }
      return {
        name: item.name,
        calories: scaled(perServing.calories, times),
        proteinGrams: scaled(perServing.proteinGrams, times),
        ...(times === 1 ? {} : { servings: times }),
        perServing,
      }
    }),
    totals: dishTotals(items, servings),
  }
}

function scaled(value: number | null | undefined, times: number): number | null {
  return value == null ? null : Math.round(value * times)
}

const NUTRIENT_KEYS = ['calories', 'proteinGrams', 'carbsGrams', 'fiberGrams'] as const

/**
 * One serving of a logged dish, from its saved per-serving nutrition, or for older entries worked back from what was
 * eaten (calories and protein only; their carbs and fiber per dish weren't saved).
 */
function oneServing(dish: LoggedDish): ServingNutrition {
  if (dish.perServing) return dish.perServing
  const eatenServings = isNumber(dish.servings) && dish.servings > 0 ? dish.servings : 1
  const perOne = (value: number | null) => (isNumber(value) ? value / eatenServings : null)
  return { calories: perOne(dish.calories), proteinGrams: perOne(dish.proteinGrams), carbsGrams: null, fiberGrams: null }
}

/** Whether changing this dish's portion on Log also changes the entry's carbs and fiber. */
export function canRescaleCarbsAndFiber(dish: LoggedDish): boolean {
  return dish.perServing !== undefined
}

/**
 * The entry with one dish changed to `servings` servings: that dish's calories and protein, and the entry's totals,
 * change by the difference. A nutrient the dish has no number for leaves the totals as they were.
 */
export function changeServings(entry: LogEntry, dishIndex: number, servings: number): LogEntry {
  const dish = entry.dishes[dishIndex]
  if (!dish || !(servings > 0)) return entry
  const perOne = oneServing(dish)
  const previousServings = isNumber(dish.servings) && dish.servings > 0 ? dish.servings : 1
  const totals = { ...entry.totals }
  for (const key of NUTRIENT_KEYS) {
    const before = scaled(perOne[key], previousServings)
    const after = scaled(perOne[key], servings)
    if (before !== null && after !== null) totals[key] = Math.max(0, totals[key] + after - before)
  }
  const { servings: _previous, ...rest } = dish
  const changed: LoggedDish = {
    ...rest,
    calories: scaled(perOne.calories, servings) ?? dish.calories,
    proteinGrams: scaled(perOne.proteinGrams, servings) ?? dish.proteinGrams,
    ...(servings === 1 ? {} : { servings }),
  }
  return { ...entry, dishes: entry.dishes.map((other, index) => (index === dishIndex ? changed : other)), totals }
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function isLogEntry(value: unknown): value is LogEntry {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Record<string, unknown>
  const totals = entry.totals as Record<string, unknown> | undefined
  return (
    typeof entry.id === 'string' &&
    typeof entry.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(entry.date) &&
    LOG_MEALS.some((meal) => meal === entry.meal) &&
    (entry.hall === OUTSIDE || DINING_HALLS.some((hall) => hall.id === entry.hall)) &&
    Array.isArray(entry.dishes) &&
    typeof totals === 'object' &&
    totals !== null &&
    isNumber(totals.calories) &&
    isNumber(totals.proteinGrams) &&
    isNumber(totals.carbsGrams) &&
    isNumber(totals.fiberGrams)
  )
}

/** The saved log, keeping only entries that are complete, so one bad entry cannot break the charts. */
export function parseMealLog(saved: string | null): LogEntry[] {
  try {
    const parsed: unknown = JSON.parse(saved ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isLogEntry) : []
  } catch {
    return []
  }
}

export function loadMealLog(): LogEntry[] {
  try {
    return parseMealLog(localStorage.getItem(STORAGE_KEY))
  } catch {
    return []
  }
}

export function saveMealLog(entries: LogEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // Not remembering is fine for this visit; nothing else depends on it being saved.
  }
}

/** Totals for each of the `days` days ending on `endDate` (YYYY-MM-DD), oldest first. */
export function dailyTotals(entries: LogEntry[], endDate: string, days: number): DayTotals[] {
  const [year, month, day] = endDate.split('-').map(Number)
  return Array.from({ length: days }, (_, index) => {
    const date = toDateString(new Date(year, month - 1, day - (days - 1 - index)))
    const eaten = entries.filter((entry) => entry.date === date)
    const sum = (pick: (totals: PlateTotals) => number) =>
      eaten.length === 0 ? null : eaten.reduce((total, entry) => total + pick(entry.totals), 0)
    return {
      date,
      mealsLogged: eaten.length,
      calories: sum((totals) => totals.calories),
      proteinGrams: sum((totals) => totals.proteinGrams),
      carbsGrams: sum((totals) => totals.carbsGrams),
      fiberGrams: sum((totals) => totals.fiberGrams),
    }
  })
}

/** Charts need at least this many days with something logged; one day is a single dot per chart. */
export const DAYS_NEEDED_FOR_CHARTS = 2

export function hasEnoughDaysForCharts(entries: LogEntry[]): boolean {
  return new Set(entries.map((entry) => entry.date)).size >= DAYS_NEEDED_FOR_CHARTS
}

/** After this many days without opening the charts, the Show charts button stands out again. */
export const DAYS_BEFORE_CHARTS_REMINDER = 7

/** The Show charts button stands out for a viewer who never opened the charts or hasn't in a week. */
export function chartsButtonStandsOut(lastSeen: string | null, today: string): boolean {
  return lastSeen === null || lastSeen <= addDays(today, -DAYS_BEFORE_CHARTS_REMINDER)
}

/**
 * Logged plates grouped by day, newest day first, and within a day the latest meal first (Dinner above Lunch),
 * so the plate eaten most recently is at the top (a snack counts as after dinner). Two plates at the same meal show the one logged last first.
 */
export function entriesByDay(entries: LogEntry[]): { date: string; entries: LogEntry[] }[] {
  const dates = [...new Set(entries.map((entry) => entry.date))].sort().reverse()
  return dates.map((date) => ({
    date,
    entries: entries
      .filter((entry) => entry.date === date)
      .reverse()
      .sort((a, b) => LOG_MEALS.indexOf(b.meal) - LOG_MEALS.indexOf(a.meal)),
  }))
}
