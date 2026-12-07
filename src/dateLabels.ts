// Readable labels for YYYY-MM-DD dates, in the phone's own language and time zone.

import type { Meal } from '../shared/menuTypes.ts'

function parseDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** "Monday, Oct 26" */
export function dayLabel(date: string): string {
  return parseDate(date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
}

/** "Mon 26" */
export function shortDayLabel(date: string): string {
  const weekday = parseDate(date).toLocaleDateString(undefined, { weekday: 'short' })
  return `${weekday} ${parseDate(date).getDate()}`
}

/** "Monday" */
export function weekdayLabel(date: string): string {
  return parseDate(date).toLocaleDateString(undefined, { weekday: 'long' })
}

/** The date `days` days after `date`, as YYYY-MM-DD. */
export function addDays(date: string, days: number): string {
  const later = parseDate(date)
  later.setDate(later.getDate() + days)
  const month = String(later.getMonth() + 1).padStart(2, '0')
  const day = String(later.getDate()).padStart(2, '0')
  return `${later.getFullYear()}-${month}-${day}`
}

export const MEAL_SEGMENTS: { value: Meal; label: string; icon: string }[] = [
  { value: 'Breakfast', label: 'Breakfast', icon: '🌅' },
  { value: 'Lunch', label: 'Lunch', icon: '☀️' },
  { value: 'Dinner', label: 'Dinner', icon: '🌙' },
]

/** Today and the next two days: how far ahead the app plans. */
export const DAYS_AHEAD = 3

/** Day choices starting today: "Today", "Tomorrow", then the weekday name, each with "Mon 26" under it. */
export function daySegments(today: string): { value: string; label: string; detail: string }[] {
  return Array.from({ length: DAYS_AHEAD }, (_, offset) => {
    const day = addDays(today, offset)
    const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : weekdayLabel(day)
    return { value: day, label, detail: shortDayLabel(day) }
  })
}
