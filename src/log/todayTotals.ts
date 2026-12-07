import { dailyTotals, type LogEntry } from '../mealLog.ts'
import { formatNumber } from './chartScale.ts'

export interface TodayTotalsLine {
  /** "1,180 / 2,700 cal", or "1,180 cal" without a calorie target. */
  calories: string
  /** "37 / 140 g protein". */
  protein: string
}

/**
 * What the viewer has logged today against their daily targets, for the top of Log. Both always show: a day with
 * nothing logged yet reads 0, and calories show without "/ target" when only protein was set on Goals.
 */
export function todayTotalsLine(
  entries: LogEntry[],
  today: string,
  dailyProteinTarget: number,
  dailyCalorieTarget: number | null,
): TodayTotalsLine {
  const [day] = dailyTotals(entries, today, 1)
  const calories = formatNumber(day.calories ?? 0)
  return {
    calories: dailyCalorieTarget === null ? `${calories} cal` : `${calories} / ${formatNumber(dailyCalorieTarget)} cal`,
    protein: `${formatNumber(day.proteinGrams ?? 0)} / ${formatNumber(dailyProteinTarget)} g protein`,
  }
}
