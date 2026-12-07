// Past plates the viewer rated highly that can be made again from the menu being viewed.

import type { LogEntry } from '../mealLog.ts'
import type { MyRatings } from '../ratings.ts'
import { SERVING_CHOICES, type PlateOption, type PlateSlot } from './suggestPlate.ts'

/** A rated dish needs at least this many stars for its plate to be offered again. */
export const HIGH_RATING_STARS = 4
/** At most this many past plates are offered, newest first. */
export const MAX_REPEAT_PLATES = 3

export interface RepeatPlate {
  /** The newest log entry with exactly these dishes. */
  entry: LogEntry
  slots: PlateSlot[]
}

/**
 * Past plates worth having again: at least one dish rated, every rated dish rated 4★ or more, and every dish
 * on today's plate options (so it fits the diet and is served here). Sauces and desserts count too, as extras.
 * The same set of dishes is offered once.
 */
export function repeatablePlates(log: LogEntry[], myRatings: MyRatings, options: PlateOption[]): RepeatPlate[] {
  const optionsByName = new Map(options.map((option) => [option.item.name, option]))
  const seen = new Set<string>()
  const plates: RepeatPlate[] = []
  const newestFirst = log.toSorted((a, b) => b.date.localeCompare(a.date))

  for (const entry of newestFirst) {
    const names = entry.dishes.map((dish) => dish.name)
    const dishSet = names.toSorted().join('|')
    if (names.length === 0 || seen.has(dishSet)) continue

    const ratings = names.flatMap((name) => (myRatings[name] === undefined ? [] : [myRatings[name]]))
    if (ratings.length === 0 || ratings.some((stars) => stars < HIGH_RATING_STARS)) continue

    const dishOptions = names.map((name) => optionsByName.get(name))
    if (dishOptions.some((option) => option === undefined)) continue

    seen.add(dishSet)
    // The plate comes back with the portions that were eaten.
    const slots = (dishOptions as PlateOption[]).map((option, index) => {
      const servings = entry.dishes[index].servings
      const isChoice = SERVING_CHOICES.some((choice) => choice === servings)
      return isChoice && servings !== 1 ? { group: option.group, option, servings } : { group: option.group, option }
    })
    plates.push({ entry, slots })
    if (plates.length === MAX_REPEAT_PLATES) break
  }
  return plates
}
