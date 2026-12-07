// "✓ Logged" for the My meal tray, kept by App so it is still there after a visit to another tab.

import type { LogEntry } from '../mealLog.ts'

/** The log entry made from My meal, and the dishes it was made from. */
export interface LoggedMyMeal {
  entryId: string
  dishNames: string[]
}

/**
 * The entry to show as logged: none once a dish was added or removed since (that is a new, unlogged meal), or
 * once the entry was deleted from the log.
 */
export function loggedEntryFor(logged: LoggedMyMeal | null, dishNames: string[], mealLog: LogEntry[]): string | null {
  if (logged === null) return null
  const sameDishes =
    logged.dishNames.length === dishNames.length && logged.dishNames.every((name, index) => name === dishNames[index])
  const stillInLog = mealLog.some((entry) => entry.id === logged.entryId)
  return sameDishes && stillInLog ? logged.entryId : null
}
