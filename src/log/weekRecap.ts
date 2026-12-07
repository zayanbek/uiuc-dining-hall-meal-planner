// "Your week on a plate": a Monday–Sunday recap of the meal log, shown as slides on Sundays.

import { DINING_HALLS, type HallId } from '../../shared/menuTypes.ts'
import { addDays } from '../dateLabels.ts'
import { dailyTotals, OUTSIDE, type LogEntry } from '../mealLog.ts'
import type { MyRatings } from '../ratings.ts'

export interface RecapWeek {
  /** The Monday, as YYYY-MM-DD. */
  start: string
  /** The Sunday, as YYYY-MM-DD. */
  end: string
}

export interface WeekRecap {
  week: RecapWeek
  /** Dining hall meals; food from outside the halls counts only in the averages. */
  mealCount: number
  hallCount: number
  topHall: { hall: HallId; mealCount: number }
  daysLogged: number
  /** Averages over the days something was logged, so a day off doesn't drag them down. */
  averageProteinGrams: number
  averageCalories: number
  /** Days whose protein reached the daily target, out of the week's 7. */
  proteinTargetDays: number
  /** Dishes first logged this week that the viewer rated 5★, A to Z. */
  lovedNewDishes: string[]
}

/** The rating that counts as loving a dish. */
export const LOVED_STARS = 5

function weekday(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).getDay()
}

export function isSunday(date: string): boolean {
  return weekday(date) === 0
}

/** The latest Monday–Sunday week that has ended by `today`; on a Sunday, the week ending today. */
export function recapWeek(today: string): RecapWeek {
  const end = addDays(today, -weekday(today))
  return { start: addDays(end, -6), end }
}

/** "Nov 2 – Nov 8" */
export function weekLabel(week: RecapWeek): string {
  const shortDate = (date: string) => {
    const [year, month, day] = date.split('-').map(Number)
    return new Date(year, month - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  }
  return `${shortDate(week.start)} – ${shortDate(week.end)}`
}

/** The recap of one week's meal log, or null if no dining hall meal was logged that week. */
export function buildWeekRecap(
  entries: LogEntry[],
  week: RecapWeek,
  dailyProteinTarget: number,
  myRatings: MyRatings,
): WeekRecap | null {
  const inWeek = entries.filter((entry) => entry.date >= week.start && entry.date <= week.end)
  const hallMeals = inWeek.filter((entry) => entry.hall !== OUTSIDE)
  if (hallMeals.length === 0) return null

  const mealsPerHall = DINING_HALLS.map((hall) => ({
    hall: hall.id,
    mealCount: hallMeals.filter((entry) => entry.hall === hall.id).length,
  })).filter((count) => count.mealCount > 0)
  // Most meals first; a tie goes to the hall listed first.
  const topHall = mealsPerHall.reduce((best, count) => (count.mealCount > best.mealCount ? count : best))

  const loggedDays = dailyTotals(inWeek, week.end, 7).filter((day) => day.mealsLogged > 0)
  const average = (pick: (day: (typeof loggedDays)[number]) => number | null) =>
    Math.round(loggedDays.reduce((total, day) => total + (pick(day) ?? 0), 0) / loggedDays.length)

  const eatenBefore = new Set(
    entries.filter((entry) => entry.date < week.start).flatMap((entry) => entry.dishes.map((dish) => dish.name)),
  )
  const lovedNewDishes = [...new Set(inWeek.flatMap((entry) => entry.dishes.map((dish) => dish.name)))]
    .filter((name) => !eatenBefore.has(name) && myRatings[name] === LOVED_STARS)
    .sort((a, b) => a.localeCompare(b))

  return {
    week,
    mealCount: hallMeals.length,
    hallCount: mealsPerHall.length,
    topHall,
    daysLogged: loggedDays.length,
    averageProteinGrams: average((day) => day.proteinGrams),
    averageCalories: average((day) => day.calories),
    proteinTargetDays: loggedDays.filter((day) => (day.proteinGrams ?? 0) >= dailyProteinTarget).length,
    lovedNewDishes,
  }
}
