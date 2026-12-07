// Suggests a balanced plate (MyPlate: protein, grain, vegetables, fruit) from the dishes marked OK.

import type { MealMenu, MenuItem } from '../../shared/menuTypes.ts'
import { isBarHeader, type Combo } from './buildYourOwn.ts'
import { foodGroup, hasGrainInside, isEntree, isLegume, isProteinSide, type FoodGroup } from './foodGroups.ts'
import { cuisineOf, grainFitsCuisine } from './grainPairing.ts'
import { isSmallServing } from './servingGuide.ts'

/** Protein per plate when no personal goals are saved. */
export const PROTEIN_TARGET_GRAMS = 30

/** A dish that can go on the plate, with every station serving it. */
export interface PlateOption {
  item: MenuItem
  group: FoodGroup
  stations: string[]
}

export interface PlateSlot {
  group: FoodGroup
  option: PlateOption
  /** Set when this dish is part of a build-your-own combo, like "Tacos at Inclusive Solutions Kitchen". */
  combo?: string
  /** How many servings of the dish are on the plate; one when not set. */
  servings?: number
}

/** The portions the plate offers for each dish. */
export const SERVING_CHOICES = [0.5, 1, 1.5, 2] as const

const FRACTIONS: Record<string, string> = { '0.5': '½', '1.5': '1½' }

/** A number of servings the way it's written on the plate: "½", "1", "1½", "2". */
export function servingsText(servings: number): string {
  return FRACTIONS[String(servings)] ?? String(servings)
}

/** The dish's name as drawn on the plate: "Grilled Chicken ×2" when it isn't one serving. */
export function dishLabel(slot: PlateSlot): string {
  const servings = slot.servings ?? 1
  return servings === 1 ? slot.option.item.name : `${slot.option.item.name} ×${servingsText(servings)}`
}

export interface PlateTotals {
  calories: number
  proteinGrams: number
  carbsGrams: number
  fiberGrams: number
}

// EatSmart sometimes lists a whole tray as one serving (a 2" pan of penne at 9,930 calories).
const MAX_SERVING_CALORIES = 1500
const MAX_SERVING_GRAMS = 1500
// One main, plus at most one protein side when the main alone is short of the protein target.
const MAX_PROTEIN_DISHES = 2
/** Surprise me picks a main with at least this much protein whenever the meal has one. */
export const PROTEIN_RICH_MAIN_GRAMS = 15
/** A suggested plate comes from at most this many stations, so it takes one or two lines, not four. */
export const MAX_PLATE_STATIONS = 2

/** False for servings no one would put on a plate, like a whole tray, so they are left off suggested plates. */
export function hasRealisticServing(item: MenuItem): boolean {
  // Serving sizes end with the weight in grams, like "2" Pan (9758g)".
  const grams = Number(item.nutrition?.servingSize.match(/\((\d+(?:\.\d+)?)g\)/)?.[1] ?? 0)
  return (item.nutrition?.calories ?? 0) <= MAX_SERVING_CALORIES && grams <= MAX_SERVING_GRAMS
}

/** The OK dishes in a meal with realistic servings, one entry per dish name even when several stations serve it. */
export function plateOptions(menu: MealMenu): PlateOption[] {
  const byName = new Map<string, PlateOption>()
  for (const station of menu.stations) {
    for (const item of station.items) {
      // A bar's header dish ("Bi Bim Bap Bar") only names the bar; its parts are listed separately.
      if (item.verdict !== 'ok' || !hasRealisticServing(item) || isBarHeader(item)) continue
      const existing = byName.get(item.name)
      if (existing) existing.stations.push(station.stationName)
      else byName.set(item.name, { item, group: foodGroup(item), stations: [station.stationName] })
    }
  }
  return [...byName.values()]
}

/** Dishes are compared by name, which stays the same even if the options list is rebuilt. */
const onPlate = (slots: PlateSlot[], option: PlateOption) =>
  slots.some((slot) => slot.option.item.name === option.item.name)
const isHalalMeat = (option: PlateOption) => option.item.traits.includes('Halal')
const protein = (option: PlateOption) => option.item.nutrition?.proteinGrams ?? 0
/** A vegetable with a real side-sized serving, not a ¼-cup topping like Sautéed Mushrooms. */
const isFullSizedVegetable = (option: PlateOption) =>
  option.group === 'vegetable' && !isSmallServing(option.item.nutrition?.servingSize ?? '')

function pickRandom<T>(choices: T[], random: () => number): T | undefined {
  return choices.length === 0 ? undefined : choices[Math.floor(random() * choices.length)]
}

/**
 * The plate slots for a build-your-own combo: the base as the grain, the protein, a vegetable topping as a
 * vegetable, and any other topping or sauce as an extra that still counts toward the totals.
 */
function comboSlots(options: PlateOption[], combo: Combo): PlateSlot[] {
  const label = `${combo.name} at ${combo.stationName}`
  const optionFor = (item: MenuItem) => options.find((option) => option.item.name === item.name)
  const parts: [MenuItem | null, (option: PlateOption) => FoodGroup][] = [
    [combo.base, () => 'grain'],
    [combo.protein, () => 'protein'],
    [combo.topping, (option) => (option.group === 'vegetable' ? 'vegetable' : 'extra')],
    [combo.sauce, () => 'extra'],
  ]
  return parts.flatMap(([item, groupFor]) => {
    const option = item ? optionFor(item) : undefined
    return option ? [{ group: groupFor(option), option, combo: label }] : []
  })
}

/**
 * The dishes that can be a plate's main: protein dishes other than sides, then the other entrées (a bean stew, a
 * stuffed portobello) so a vegan meal with few protein-rich dishes still has mains. Sides only when nothing else is.
 */
export function mainDishOptions(options: PlateOption[]): PlateOption[] {
  const proteins = options.filter((option) => option.group === 'protein')
  const proteinMains = proteins.filter((option) => !isProteinSide(option.item))
  const otherEntrees = options.filter((option) => option.group !== 'protein' && isEntree(option.item))
  const mains = [...proteinMains, ...otherEntrees]
  return mains.length > 0 ? mains : proteins
}

/** Whether the plate's main (or combo) already holds its grain, so the Grains section shows "In your main". */
export function grainIsInMain(slots: PlateSlot[]): boolean {
  return slots.some((slot) => slot.group === 'protein' && !slot.combo && hasGrainInside(slot.option.item))
}

/**
 * Who goes first for Surprise me's main: a protein-rich halal meat (for the halal diet), then any protein-rich
 * main, then the halal meats, the protein mains, and finally any entrée.
 */
function mainPoolFor(options: PlateOption[], preferHalalMeat: boolean): PlateOption[] {
  const mains = mainDishOptions(options)
  const proteinMains = mains.filter((option) => option.group === 'protein')
  const halalMeats = preferHalalMeat ? proteinMains.filter(isHalalMeat) : []
  const rich = (pool: PlateOption[]) => pool.filter((option) => protein(option) >= PROTEIN_RICH_MAIN_GRAMS)
  const pools = [rich(halalMeats), rich(proteinMains), halalMeats, proteinMains, mains]
  return pools.find((pool) => pool.length > 0) ?? []
}

/**
 * The stations to fill the rest of the plate from: the main's alone when it has the grain and vegetables the plate
 * still needs, otherwise also the station (up to two in all) that fills the most of them. Among equal candidates,
 * one with fruit wins, so the fruit doesn't need a line of its own.
 */
function plateStations(
  options: PlateOption[],
  slots: PlateSlot[],
  needs: { grain: number; vegetable: number },
  fitsMain: (grain: PlateOption) => boolean,
  random: () => number,
): Set<string> {
  const chosen = new Set(slots.flatMap((slot) => slot.option.stations))
  const allStations = [...new Set(options.flatMap((option) => option.stations))]
  // Small vegetables (a ¼ cup of mushrooms) don't count toward a station's vegetables: the plate prefers full ones.
  // Neither do grains that don't go with the main (cornbread next to a curry).
  const available = (group: FoodGroup, stations: Set<string>) =>
    options.filter(
      (option) =>
        option.group === group &&
        (group !== 'vegetable' || isFullSizedVegetable(option)) &&
        (group !== 'grain' || fitsMain(option)) &&
        !onPlate(slots, option) &&
        option.stations.some((name) => stations.has(name)),
    ).length
  const filled = (stations: Set<string>) =>
    Math.min(needs.grain, available('grain', stations)) + Math.min(needs.vegetable, available('vegetable', stations))
  while (chosen.size < MAX_PLATE_STATIONS) {
    const candidates = allStations.filter((name) => !chosen.has(name))
    const scored = candidates.map((name) => {
      const stations = new Set([...chosen, name])
      return { name, filled: filled(stations), hasFruit: available('fruit', stations) > 0 }
    })
    const mostFilled = Math.max(...scored.map((station) => station.filled))
    // Another station only when it fills something the plate's stations can't (or there is no station yet).
    if (candidates.length === 0 || (chosen.size > 0 && mostFilled <= filled(chosen))) break
    const best = scored.filter((station) => station.filled === mostFilled)
    const withFruit = best.filter((station) => station.hasFruit)
    const pick = pickRandom(withFruit.length > 0 ? withFruit : best, random)
    if (!pick) break
    chosen.add(pick.name)
  }
  return chosen
}

/**
 * One main (protein-rich first, and halal meat first for the halal diet), one grain unless the main already holds
 * one (pizza, pasta, a sandwich), and two vegetables, from the main's station when it has them and otherwise from
 * at most two stations when the menu allows, plus a fruit whenever any station serves one. When the plate is short
 * of the protein target, the most protein-rich side (eggs, salad-bar chicken, tofu, chickpeas) is added, never a
 * second main.
 * `proteinTargetGrams` is the per-plate target (from personal goals, or the 30 g default).
 * `random` returns a number in [0, 1), like Math.random; tests pass a fixed one.
 * With a `combo`, the plate starts from that build-your-own combo and fills in whatever it is missing.
 * With a `main` (a dish the viewer picked), the plate is built around that dish instead.
 */
export function suggestPlate(
  options: PlateOption[],
  preferHalalMeat: boolean,
  random: () => number = Math.random,
  proteinTargetGrams: number = PROTEIN_TARGET_GRAMS,
  combo: Combo | null = null,
  main: PlateOption | null = null,
): PlateSlot[] {
  const inGroup = (group: FoodGroup) => options.filter((option) => option.group === group)
  // The main always sits in the Protein section, even a low-protein entrée like a bean stew.
  const slots: PlateSlot[] = combo ? comboSlots(options, combo) : main ? [{ group: 'protein', option: main }] : []
  const count = (group: FoodGroup) => slots.filter((slot) => slot.group === group).length
  // Empty until the main is on the plate; then the main's station and at most one more.
  let stations = new Set<string>()
  const atPlateStations = (option: PlateOption) => option.stations.some((name) => stations.has(name))
  // Dishes from the plate's stations come first; another station only when they have none left in that group.
  const nearby = (choices: PlateOption[]) => {
    const unused = choices.filter((choice) => !onPlate(slots, choice))
    const atStations = unused.filter(atPlateStations)
    return atStations.length > 0 ? atStations : unused
  }
  const take = (group: FoodGroup, choices: PlateOption[]) => {
    const option = pickRandom(nearby(choices), random)
    if (option) slots.push({ group, option })
  }

  if (count('protein') === 0) take('protein', mainPoolFor(options, preferHalalMeat))
  const needsGrain = count('grain') === 0 && !grainIsInMain(slots)
  // The grain goes with the main's style: rice with a curry, a tortilla with carnitas. With none served, the plate
  // has no grain rather than a clashing one; the viewer can still add any grain.
  const mainSlot = slots.find((slot) => slot.group === 'protein')
  const cuisine = mainSlot ? cuisineOf(mainSlot.option.item) : null
  const fitsMain = (grain: PlateOption) => grainFitsCuisine(grain.item, cuisine)
  stations = plateStations(
    options,
    slots,
    { grain: needsGrain ? 1 : 0, vegetable: Math.max(0, 2 - count('vegetable')) },
    fitsMain,
    random,
  )
  if (needsGrain) take('grain', inGroup('grain').filter(fitsMain))
  // Full-sized vegetables first, from any station; a small one only when none is left. Only one bean dish when
  // another full-sized vegetable is served, so a plate isn't Pinto Beans and Northern Beans.
  while (count('vegetable') < 2 && inGroup('vegetable').some((option) => !onPlate(slots, option))) {
    const hasBeans = slots.some((slot) => slot.group === 'vegetable' && isLegume(slot.option.item))
    const unused = inGroup('vegetable').filter((option) => !onPlate(slots, option))
    const fullSized = unused.filter(isFullSizedVegetable)
    const fullAndVaried = hasBeans ? fullSized.filter((option) => !isLegume(option.item)) : fullSized
    take('vegetable', [fullAndVaried, fullSized, unused].find((pool) => pool.length > 0) ?? [])
  }
  // Only a few stations serve fruit, so a plate always gets one, from another line if it has to.
  take('fruit', inGroup('fruit'))

  // The most protein-rich side, at the plate's stations when one is there, closes as much of the gap as it can.
  const proteinDishes = slots.filter((slot) => slot.group === 'protein').length
  if (plateTotals(slots).proteinGrams < proteinTargetGrams && proteinDishes < MAX_PROTEIN_DISHES) {
    const sides = nearby(inGroup('protein').filter((option) => isProteinSide(option.item)))
    const best = [...sides].sort((a, b) => protein(b) - protein(a))[0]
    if (best) slots.push({ group: 'protein', option: best })
  }
  return slots
}

/** Whether two plates hold the same dishes, in any order. */
export function sameDishes(a: PlateSlot[], b: PlateSlot[]): boolean {
  const names = (slots: PlateSlot[]) =>
    slots
      .map((slot) => slot.option.item.name)
      .sort()
      .join('|')
  return names(a) === names(b)
}

/** Other dishes in the same food group that could replace the one in this slot, favorites first. */
export function swapChoices(
  options: PlateOption[],
  slots: PlateSlot[],
  slotIndex: number,
  favorites: Set<string> = new Set(),
): PlateOption[] {
  return choicesInGroup(options, slots, slots[slotIndex].group, favorites)
}

/** Dishes in a food group that aren't on the plate yet, favorites first, such as grains to add as an extra one. */
export function choicesInGroup(
  options: PlateOption[],
  slots: PlateSlot[],
  group: FoodGroup,
  favorites: Set<string> = new Set(),
): PlateOption[] {
  const isFavorite = (option: PlateOption) => (favorites.has(option.item.name) ? 0 : 1)
  return options
    .filter((option) => option.group === group && !onPlate(slots, option))
    .sort((a, b) => isFavorite(a) - isFavorite(b))
}

/** The sections whose dishes can be removed and added to, with the add button's words. */
export const ADD_DISH_LABEL: Partial<Record<FoodGroup, string>> = {
  grain: 'Add a grain',
  protein: 'Add a protein',
  vegetable: 'Add a vegetable',
}

/**
 * What an empty section on the drawn plate says: the main already holds the grain, the meal has dishes for it that
 * aren't on the plate (removed, or a past plate without one), or the meal serves none the viewer can eat.
 */
export function emptySectionText(options: PlateOption[], slots: PlateSlot[], group: FoodGroup): string {
  if (group === 'grain' && grainIsInMain(slots)) return 'In your main'
  return choicesInGroup(options, slots, group).length > 0 ? 'Not on this plate' : 'None served'
}

export function plateTotals(slots: PlateSlot[]): PlateTotals {
  return dishTotals(
    slots.map((slot) => slot.option.item),
    slots.map((slot) => slot.servings ?? 1),
  )
}

/**
 * Calories and macros added up over any list of dishes, each times its number of servings (one when not given);
 * a missing value counts as zero. Rounded to whole numbers, since half a serving can give half a gram.
 */
export function dishTotals(items: MenuItem[], servings: number[] = []): PlateTotals {
  const sum = (pick: (item: MenuItem) => number | null | undefined) =>
    Math.round(items.reduce((total, item, index) => total + (pick(item) ?? 0) * (servings[index] ?? 1), 0))
  return {
    calories: sum((item) => item.nutrition?.calories),
    proteinGrams: sum((item) => item.nutrition?.proteinGrams),
    carbsGrams: sum((item) => item.nutrition?.carbsGrams),
    fiberGrams: sum((item) => item.nutrition?.fiberGrams),
  }
}
