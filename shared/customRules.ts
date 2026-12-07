// "Build your own" diet: foods to avoid (enough to make religious diets like halal, kosher, Hindu, or Jain),
// allergens and typed ingredients, and per-dish limits for health diets like low salt, low carb, or low sugar.
// Foods are judged in dietCheck.ts, where the ingredient search lives; this file holds the rules themselves.

import type { Dish, Nutrition } from './menuTypes.ts'

export const CUSTOM_FOODS = [
  { id: 'pork', label: 'Pork' },
  { id: 'beef', label: 'Beef' },
  { id: 'meat', label: 'All meat & poultry' },
  { id: 'fish', label: 'Fish' },
  { id: 'shellfish', label: 'Shellfish' },
  { id: 'eggs', label: 'Eggs' },
  { id: 'milk', label: 'Milk & dairy' },
  { id: 'gelatin', label: 'Gelatin' },
  { id: 'alcohol', label: 'Alcohol' },
  { id: 'honey', label: 'Honey' },
  { id: 'rootVegetables', label: 'Onion, garlic & root vegetables' },
] as const
export type CustomFoodId = (typeof CUSTOM_FOODS)[number]['id']

export const MEAT_RULES = [
  { id: 'any', label: 'Any meat' },
  { id: 'halal', label: 'Halal only' },
  { id: 'kosher', label: 'Kosher only' },
] as const
export type MeatRule = (typeof MEAT_RULES)[number]['id']

/** Allergens EatSmart labels dishes with, beyond gluten, which has its own switch. */
export const AVOIDABLE_TRAITS = ['Soy', 'Peanuts', 'Tree Nuts', 'Sesame', 'Corn', 'Coconut', 'Sulfites']

export const LIMITS = [
  { key: 'maxSodiumMg', label: 'Sodium', unit: 'mg', name: 'sodium', hint: 'Low salt: about 600 mg per dish' },
  { key: 'maxCarbsGrams', label: 'Carbs', unit: 'g', name: 'carbs', hint: 'Low carb: about 20 g per dish' },
  { key: 'maxSugarGrams', label: 'Sugar', unit: 'g', name: 'sugar', hint: 'Low sugar: about 10 g per dish' },
  { key: 'maxFatGrams', label: 'Fat', unit: 'g', name: 'fat', hint: 'Low fat: about 15 g per dish' },
  { key: 'maxCalories', label: 'Calories', unit: 'cal', name: 'calories', hint: '' },
] as const
export type LimitKey = (typeof LIMITS)[number]['key']

const NUTRITION_FOR_LIMIT: Record<LimitKey, keyof Nutrition> = {
  maxSodiumMg: 'sodiumMg',
  maxCarbsGrams: 'carbsGrams',
  maxSugarGrams: 'sugarGrams',
  maxFatGrams: 'fatGrams',
  maxCalories: 'calories',
}

export interface CustomRules extends Record<LimitKey, number | null> {
  avoidFoods: CustomFoodId[]
  meat: MeatRule
  /** Labels from AVOIDABLE_TRAITS. */
  avoidTraits: string[]
  /** Words typed by the viewer, searched for in each dish's name and ingredients. */
  avoidWords: string[]
}

export const NO_CUSTOM_RULES: CustomRules = {
  avoidFoods: [],
  meat: 'any',
  avoidTraits: [],
  avoidWords: [],
  maxSodiumMg: null,
  maxCarbsGrams: null,
  maxSugarGrams: null,
  maxFatGrams: null,
  maxCalories: null,
}

/** Whether two sets of rules check the same things, whatever order they were picked in. */
export function sameRules(a: CustomRules, b: CustomRules): boolean {
  const sorted = (rules: CustomRules) =>
    JSON.stringify({
      ...rules,
      avoidFoods: [...rules.avoidFoods].sort(),
      avoidTraits: [...rules.avoidTraits].sort(),
      avoidWords: [...rules.avoidWords].sort(),
    })
  return sorted(a) === sorted(b)
}

/** One thing a diet line says: a food or ingredient ruled out (grouped as "no pork, beef"), or anything else. */
export interface RuleItem {
  avoid: boolean
  text: string
}

/**
 * What these rules add to or take away from the base rules, one item each. With no base, that's every rule; with a
 * listed diet's preset as the base, it's only what the viewer changed.
 */
export function ruleChanges(rules: CustomRules, base: CustomRules = NO_CUSTOM_RULES): RuleItem[] {
  const foodLabel = (id: CustomFoodId) => CUSTOM_FOODS.find((food) => food.id === id)?.label.toLowerCase() ?? id
  const added = <T>(now: readonly T[], before: readonly T[]) => now.filter((item) => !before.includes(item))
  const items: RuleItem[] = [
    ...added(rules.avoidFoods, base.avoidFoods).map((id) => ({ avoid: true, text: foodLabel(id) })),
    ...added(rules.avoidTraits, base.avoidTraits).map((trait) => ({ avoid: true, text: trait.toLowerCase() })),
    ...added(rules.avoidWords, base.avoidWords).map((word) => ({ avoid: true, text: word })),
  ]
  if (rules.meat !== base.meat && !rules.avoidFoods.includes('meat')) {
    items.push({ avoid: false, text: rules.meat === 'any' ? 'any meat' : `${rules.meat} meat only` })
  }
  for (const { key, name, unit } of LIMITS) {
    if (rules[key] === base[key]) continue
    const spaced = unit === 'cal' ? '' : ` ${unit}`
    items.push({ avoid: false, text: rules[key] === null ? `no ${name} limit` : `${name} ≤ ${rules[key]}${spaced}` })
  }
  const allowed = [
    ...added(base.avoidFoods, rules.avoidFoods).map(foodLabel),
    ...added(base.avoidTraits, rules.avoidTraits).map((trait) => trait.toLowerCase()),
    ...added(base.avoidWords, rules.avoidWords),
  ]
  return [...items, ...allowed.map((text) => ({ avoid: false, text: `${text} allowed` }))]
}

/** The items as one short line: at most `max` of them, then "+N more", so many rules don't make it long. */
export function formatRuleItems(items: RuleItem[], max: number): string {
  const shown = items.slice(0, max)
  const parts: string[] = []
  for (let index = 0; index < shown.length; index++) {
    if (!shown[index].avoid) {
      parts.push(shown[index].text)
      continue
    }
    const run: string[] = []
    while (index < shown.length && shown[index].avoid) run.push(shown[index++].text)
    index--
    parts.push(`no ${run.join(', ')}`)
  }
  if (items.length > max) parts.push(`+${items.length - max} more`)
  return parts.join(' · ')
}

/** Splits typed text like "mushroom, cilantro" into cleaned, lowercase words with no repeats. */
export function parseAvoidWords(typed: string): string[] {
  const words = typed
    .split(',')
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length > 0 && word.length <= 40)
  return [...new Set(words)]
}

/** A whole positive number typed into a limit box; blank means no limit, and anything else is an error. */
export function parseLimit(typed: string): { value: number | null; error: string | null } {
  const trimmed = typed.trim()
  if (trimmed === '') return { value: null, error: null }
  if (!/^\d+$/.test(trimmed) || Number(trimmed) === 0) {
    return { value: null, error: 'Enter a whole number above 0, or leave it blank' }
  }
  return { value: Number(trimmed), error: null }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * The allergen, typed-ingredient, and limit rules for one dish: reasons to avoid it, and reasons it can't be
 * checked (a limit is set but the label doesn't give that number).
 */
export function checkTraitsWordsAndLimits(dish: Dish, rules: CustomRules): { avoid: string[]; unknown: string[] } {
  const avoid: string[] = []
  const unknown: string[] = []

  const traits = rules.avoidTraits.filter((trait) => dish.traits.includes(trait))
  if (traits.length > 0) avoid.push(`Contains ${traits.join(', ').toLowerCase()}`)

  const text = `${dish.name} ${dish.ingredients ?? ''}`
  const words = rules.avoidWords.filter((word) => new RegExp(`\\b${escapeRegExp(word)}`, 'i').test(text))
  if (words.length > 0) avoid.push(`Contains ${words.join(', ')}`)

  for (const { key, name, unit } of LIMITS) {
    const max = rules[key]
    if (max === null) continue
    const amount = dish.nutrition?.[NUTRITION_FOR_LIMIT[key]]
    const spaced = unit === 'cal' ? '' : ` ${unit}`
    if (typeof amount !== 'number') unknown.push(`No ${name} on the label`)
    else if (amount > max) avoid.push(`${amount}${spaced} ${name}, over your ${max}${spaced} limit`)
  }
  return { avoid, unknown }
}

/** Saved rules read back from storage; anything malformed is dropped rather than trusted. */
export function parseCustomRules(saved: unknown): CustomRules {
  if (typeof saved !== 'object' || saved === null) return NO_CUSTOM_RULES
  const fields = saved as Record<string, unknown>
  const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [])
  const limit = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null)
  const foodIds: string[] = CUSTOM_FOODS.map((food) => food.id)
  return {
    avoidFoods: strings(fields.avoidFoods).filter((id): id is CustomFoodId => foodIds.includes(id)),
    meat: MEAT_RULES.find((rule) => rule.id === fields.meat)?.id ?? 'any',
    avoidTraits: strings(fields.avoidTraits).filter((trait) => AVOIDABLE_TRAITS.includes(trait)),
    avoidWords: parseAvoidWords(strings(fields.avoidWords).join(',')),
    maxSodiumMg: limit(fields.maxSodiumMg),
    maxCarbsGrams: limit(fields.maxCarbsGrams),
    maxSugarGrams: limit(fields.maxSugarGrams),
    maxFatGrams: limit(fields.maxFatGrams),
    maxCalories: limit(fields.maxCalories),
  }
}
