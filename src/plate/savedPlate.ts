// The plate built on Plan, kept by App so it is still there after a visit to another tab.

import type { LogEntry } from '../mealLog.ts'
import type { Combo } from './buildYourOwn.ts'
import type { PlateOption, PlateSlot } from './suggestPlate.ts'

/** What the plate is built around: a dish the viewer picked, a build-your-own combo, or nothing (the app picks). */
export type MainPick = { kind: 'dish'; option: PlateOption } | { kind: 'combo'; combo: Combo } | { kind: 'surprise' }

export interface BuiltPlate {
  slots: PlateSlot[]
  main: MainPick
  /** Brought back from the log: its empty sections weren't on that plate, not missing from the menu. */
  isRepeat: boolean
  /** The log entry for the plate as it is now; any change to the plate makes it a new, unlogged plate. */
  loggedEntryId: string | null
}

/** A built plate and the hall, day, meal, and diet it was built for. */
export interface SavedPlate {
  key: string
  plate: BuiltPlate
}

/**
 * The plate to show for the hall, day, meal, and diet on screen: none if it was built for different ones, and
 * no longer marked logged if that entry was deleted from the log since.
 */
export function plateFor(saved: SavedPlate | null, key: string, mealLog: LogEntry[]): BuiltPlate | null {
  if (saved === null || saved.key !== key) return null
  const { plate } = saved
  if (plate.loggedEntryId !== null && !mealLog.some((entry) => entry.id === plate.loggedEntryId)) {
    return { ...plate, loggedEntryId: null }
  }
  return plate
}
