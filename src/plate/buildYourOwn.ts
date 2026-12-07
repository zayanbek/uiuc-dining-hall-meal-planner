// Build-your-own stations: days when a station serves parts to assemble (a bibimbap bar, tacos,
// burgers) instead of finished dishes.

import type { MenuItem, StationMenu } from '../../shared/menuTypes.ts'
import { foodGroup } from './foodGroups.ts'

export type PartRole = 'base' | 'protein' | 'topping' | 'sauce' | 'other'

export const ROLE_LABEL: Record<PartRole, string> = {
  base: 'Base',
  protein: 'Protein',
  topping: 'Toppings',
  sauce: 'Sauces',
  other: 'More',
}

export const ROLE_ORDER: PartRole[] = ['base', 'protein', 'topping', 'sauce', 'other']

/** A dish that only names the bar ("Bi Bim Bap Bar", "Build Your Own Pasta Bowl"); it has no nutrition of its own. */
export function isBarHeader(item: MenuItem): boolean {
  return (
    /\b(bar|build your own|make your own)\b/i.test(item.name) &&
    item.nutrition?.calories == null &&
    !item.ingredients
  )
}

// Bases that mean "assemble something" on their own; rice and noodles only count inside a labeled bar.
const ASSEMBLY_BASES: { pattern: RegExp; comboName: (proteins: MenuItem[]) => string }[] = [
  { pattern: /\b(tortillas?|taco shells?|taco)\b/i, comboName: () => 'Tacos' },
  {
    pattern: /\bbuns?\b/i,
    comboName: (proteins) => (proteins.some((item) => /\bburgers?\b/i.test(item.name)) ? 'Burger' : 'Sandwich'),
  },
  { pattern: /\bnaan\b/i, comboName: () => 'Naan wrap' },
  { pattern: /\bwraps?\b/i, comboName: () => 'Wrap' },
]
const BASE_WORDS = new RegExp(
  '\\b(tortillas?|taco shells?|buns?|naan|wraps?|pita|rice|noodles?|pasta|penne|farfalle|fettuccine|' +
    'spaghetti|potato(es)?|quinoa|spelt|farro|lentils)\\b',
  'i',
)
const SWEETS = /\b(cake|cookies?|pie|brownies?|dessert|cinnamon)\b/i

export function partRole(item: MenuItem): PartRole {
  if (isBarHeader(item) || SWEETS.test(item.name) || item.category === 'Desserts' || item.category === 'Soups') {
    return 'other'
  }
  if (/\btoppings?\b/i.test(item.name) || ['Toppings', 'Vegetables', 'Cheeses'].includes(item.category)) {
    return 'topping'
  }
  if (['Sauces', 'Dressings & Condiments'].includes(item.category)) return 'sauce'
  // A salad is a side, never something to build on, even a noodle salad.
  if (item.category === 'Salads & Salad Bar') return foodGroup(item) === 'vegetable' ? 'topping' : 'other'
  if (item.category === 'Proteins' || foodGroup(item) === 'protein') return 'protein'
  if (['Starches', 'Breads'].includes(item.category) || BASE_WORDS.test(item.name)) return 'base'
  return 'other'
}

export interface BuildYourOwnInfo {
  /** "Bi Bim Bap Bar", "Tacos", "Burger"... */
  comboName: string
  /** The dish that only names the bar, if the station has one. */
  header: MenuItem | null
  /** For stations recognized by their base (tortillas, buns, naan), only that kind of base makes the combo. */
  basePattern: RegExp | null
}

/** Whether a station is build-your-own today, and what to call what you assemble there. */
export function buildYourOwnInfo(station: StationMenu): BuildYourOwnInfo | null {
  const header = station.items.find(isBarHeader) ?? null
  if (header) return { comboName: header.name, header, basePattern: null }

  const roles = station.items.map((item) => ({ item, role: partRole(item) }))
  const proteins = roles.filter(({ role }) => role === 'protein').map(({ item }) => item)
  const hasExtras = roles.some(({ role }) => role === 'topping' || role === 'sauce')
  const assemblyFor = (item: MenuItem) => ASSEMBLY_BASES.find(({ pattern }) => pattern.test(item.name))
  const base = roles.find(({ item, role }) => role === 'base' && assemblyFor(item))
  const assembly = base && assemblyFor(base.item)
  if (!assembly || proteins.length === 0 || !hasExtras) return null
  return { comboName: assembly.comboName(proteins), header: null, basePattern: assembly.pattern }
}

/** One assembled combo: a base, a protein, and up to one topping and one sauce, all allowed by the diet. */
export interface Combo {
  name: string
  stationName: string
  base: MenuItem
  protein: MenuItem
  topping: MenuItem | null
  sauce: MenuItem | null
}

function pick<T>(choices: T[], random: () => number): T | undefined {
  return choices.length === 0 ? undefined : choices[Math.floor(random() * choices.length)]
}

/**
 * The combos the viewer could assemble at each build-your-own station, using only OK dishes.
 * For a halal diet the protein is halal meat when the station has any.
 */
export function findCombos(stations: StationMenu[], preferHalalMeat: boolean, random: () => number): Combo[] {
  const combos: Combo[] = []
  for (const station of stations) {
    const info = buildYourOwnInfo(station)
    if (!info) continue
    const usable = station.items.filter((item) => item.verdict === 'ok' && !isBarHeader(item))
    const withRole = (role: PartRole) => usable.filter((item) => partRole(item) === role)
    const proteins = withRole('protein')
    const halalMeats = preferHalalMeat ? proteins.filter((item) => item.traits.includes('Halal')) : []
    // "Tacos" must be built on tortillas, not the station's rice.
    const bases = withRole('base').filter((item) => !info.basePattern || info.basePattern.test(item.name))
    const base = pick(bases, random)
    const protein = pick(halalMeats.length > 0 ? halalMeats : proteins, random)
    if (!base || !protein) continue
    // Prefer a real vegetable topping, which also counts as a vegetable on the plate.
    const toppings = withRole('topping')
    const vegetableToppings = toppings.filter((item) => foodGroup(item) === 'vegetable')
    combos.push({
      name: info.comboName,
      stationName: station.stationName,
      base,
      protein,
      topping: pick(vegetableToppings.length > 0 ? vegetableToppings : toppings, random) ?? null,
      sauce: pick(withRole('sauce'), random) ?? null,
    })
  }
  return combos
}
