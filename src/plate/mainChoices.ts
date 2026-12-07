// The dishes offered as a plate's main before the rest of the plate is filled in.

import { mainDishOptions, type PlateOption } from './suggestPlate.ts'

/**
 * The main dishes the viewer can eat (not sides like salad-bar chicken), in the order they are offered: favorites first,
 * then halal meat (for the halal diet), then the most protein.
 */
export function mainChoices(options: PlateOption[], preferHalalMeat: boolean, favorites: Set<string>): PlateOption[] {
  const rank = (option: PlateOption) =>
    (favorites.has(option.item.name) ? 0 : 2) + (preferHalalMeat && option.item.traits.includes('Halal') ? 0 : 1)
  return mainDishOptions(options).sort(
    (a, b) => rank(a) - rank(b) || (b.item.nutrition?.proteinGrams ?? 0) - (a.item.nutrition?.proteinGrams ?? 0),
  )
}
