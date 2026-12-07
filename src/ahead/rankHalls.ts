// Planning ahead: the best plate at each hall for one meal, and which hall looks best overall.

import type { MealMenu } from '../../shared/menuTypes.ts'
import { findCombos, isBarHeader } from '../plate/buildYourOwn.ts'
import { plateOptions, plateTotals, suggestPlate, type PlateSlot } from '../plate/suggestPlate.ts'

const PLATE_GROUPS = ['protein', 'grain', 'vegetable', 'fruit'] as const
// How many plates to try per hall; plates are random, so trying several finds a good one.
const PLATES_TO_TRY = 24

/** A random number generator that gives the same numbers for the same seed, so a card's plate stays put. */
export function seededRandom(seed: string): () => number {
  let state = 0
  for (const character of seed) state = (Math.imul(state, 31) + character.charCodeAt(0)) | 0
  return () => {
    // mulberry32: a small, well-known generator.
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** Higher is better: protein toward the target (most of the score), a full plate, and favorites on it. */
export function scorePlate(slots: PlateSlot[], proteinTargetGrams: number, favorites: Set<string>): number {
  const protein = plateTotals(slots).proteinGrams
  const proteinScore = proteinTargetGrams <= 0 ? 1 : Math.min(protein / proteinTargetGrams, 1)
  const groupsCovered = PLATE_GROUPS.filter((group) => slots.some((slot) => slot.group === group)).length
  const favoritesOnPlate = slots.filter((slot) => favorites.has(slot.option.item.name)).length
  return proteinScore * 100 + groupsCovered * 10 + favoritesOnPlate * 15
}

export interface HallSummary {
  bestPlate: PlateSlot[]
  plateScore: number
  okCount: number
  hasHalalMeat: boolean
  /** Favorite dishes this hall serves at this meal (that the diet allows). */
  favoritesServed: string[]
  score: number
}

interface Preferences {
  preferHalalMeat: boolean
  proteinTargetGrams: number
  favorites: Set<string>
}

/** The best of several suggested plates at one hall, plus what makes the hall worth going to. */
export function summarizeHall(menu: MealMenu, preferences: Preferences, seed: string): HallSummary {
  const { preferHalalMeat, proteinTargetGrams, favorites } = preferences
  const random = seededRandom(seed)
  const options = plateOptions(menu)
  const okItems = menu.stations.flatMap((station) => station.items).filter((item) => item.verdict === 'ok')
  const okDishes = okItems.filter((item) => !isBarHeader(item))

  let bestPlate: PlateSlot[] = []
  let plateScore = -1
  for (let attempt = 0; attempt < PLATES_TO_TRY; attempt++) {
    // Every other attempt starts from a build-your-own combo, when the hall has one.
    const combos = attempt % 2 === 0 ? findCombos(menu.stations, preferHalalMeat, random) : []
    const combo = combos.length > 0 ? combos[Math.floor(random() * combos.length)] : null
    const plate = suggestPlate(options, preferHalalMeat, random, proteinTargetGrams, combo)
    const score = scorePlate(plate, proteinTargetGrams, favorites)
    if (score > plateScore) {
      bestPlate = plate
      plateScore = score
    }
  }

  const favoritesServed = [...new Set(okDishes.map((item) => item.name).filter((name) => favorites.has(name)))]
  const okCount = new Set(okDishes.map((item) => item.name)).size
  return {
    bestPlate,
    plateScore: Math.max(0, plateScore),
    okCount,
    hasHalalMeat: okDishes.some((item) => item.traits.includes('Halal')),
    favoritesServed,
    // The plate matters most; favorites and variety break ties.
    score: Math.max(0, plateScore) + favoritesServed.length * 10 + Math.min(okCount, 40) * 0.5,
  }
}

/** The hall with the highest score, or null when no hall has anything to eat. */
export function bestHall<Id>(summaries: { id: Id; summary: HallSummary }[]): Id | null {
  const withFood = summaries.filter(({ summary }) => summary.okCount > 0)
  if (withFood.length === 0) return null
  return withFood.reduce((best, current) => (current.summary.score > best.summary.score ? current : best)).id
}
