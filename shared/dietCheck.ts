// Checks each dish against the viewer's diet and allergy settings.
// Labels come from EatSmart; for things it doesn't label well, the ingredient list is searched.
// A keyword search can miss things, so "ok" means "nothing found", not "certified".

import {
  NO_CUSTOM_RULES,
  checkTraitsWordsAndLimits,
  formatRuleItems,
  ruleChanges,
  type CustomRules,
  type RuleItem,
} from './customRules.ts'
import type { Dish, HallMeal, MealMenu, Verdict } from './menuTypes.ts'

export interface DietResult {
  verdict: Verdict
  reasons: string[]
}

export const DIETS = [
  { id: 'halal', label: 'Halal', description: 'Halal meat or vegetarian · no pork, gelatin, or alcohol' },
  { id: 'halalVegetarian', label: 'Halal + Vegetarian', description: 'No meat or fish · no gelatin or alcohol' },
  { id: 'vegetarian', label: 'Vegetarian', description: 'No meat, fish, or gelatin' },
  { id: 'vegan', label: 'Vegan', description: 'No animal products, including milk, eggs, and honey' },
  { id: 'jain', label: 'Jain', description: 'Vegetarian, no eggs, no root vegetables like onion or potato' },
  { id: 'kosher', label: 'Kosher', description: 'Few dishes are labeled kosher, so most will say "Check"' },
  { id: 'none', label: 'No restrictions', description: 'Every dish is OK unless an allergy setting rules it out' },
  { id: 'custom', label: 'Build your own', description: 'Your own rules: foods to avoid and limits per dish' },
] as const
export type DietId = (typeof DIETS)[number]['id']

export type PresetDietId = Exclude<DietId, 'custom'>

/** A diet the viewer saved under a name ("Plan A") to switch to from the top bar. */
export interface SavedPlan {
  id: string
  name: string
  rules: CustomRules
  /** The listed diet it started from, if any, so the Plan line can say what was changed. */
  basedOn?: PresetDietId
}

export interface DietProfile {
  diet: DietId
  glutenFree: boolean
  lactoseIntolerant: boolean
  /** The "Build your own" rules; kept while another diet is picked, so switching back restores them. */
  custom?: CustomRules
  /** When the custom rules are a personalized copy of a listed diet, which one (its "default"). */
  customBasedOn?: PresetDietId
  /** Saved plans, listed first in the Diet selectors. */
  plans?: SavedPlan[]
  /** The saved plan in use; its rules are copied into `custom` when it's picked. */
  planId?: string
}

/** The saved plan in use, if any. */
export function activePlan(profile: DietProfile): SavedPlan | undefined {
  return profile.diet === 'custom' ? profile.plans?.find((plan) => plan.id === profile.planId) : undefined
}

/**
 * Each listed diet written as builder rules, so it can be opened in the builder and personalized. Untouched, a diet
 * still uses its own checker below, which knows more (halal allows shrimp; kosher won't mix meat and dairy).
 */
export const DIET_PRESETS: Record<PresetDietId, CustomRules> = {
  halal: { ...NO_CUSTOM_RULES, avoidFoods: ['pork', 'gelatin', 'alcohol'], meat: 'halal' },
  halalVegetarian: { ...NO_CUSTOM_RULES, avoidFoods: ['meat', 'fish', 'shellfish', 'gelatin', 'alcohol'] },
  vegetarian: { ...NO_CUSTOM_RULES, avoidFoods: ['meat', 'fish', 'shellfish', 'gelatin'] },
  vegan: { ...NO_CUSTOM_RULES, avoidFoods: ['meat', 'fish', 'shellfish', 'eggs', 'milk', 'gelatin', 'honey'] },
  jain: { ...NO_CUSTOM_RULES, avoidFoods: ['meat', 'fish', 'shellfish', 'eggs', 'gelatin', 'rootVegetables'] },
  kosher: { ...NO_CUSTOM_RULES, avoidFoods: ['pork', 'shellfish', 'gelatin'], meat: 'kosher' },
  none: NO_CUSTOM_RULES,
}

export const DEFAULT_PROFILE: DietProfile = { diet: 'halal', glutenFree: false, lactoseIntolerant: false }

export function findDiet(id: string | null | undefined) {
  return DIETS.find((diet) => diet.id === id)
}

// Always pork. Bacon, ham, pepperoni and the like can be made from other meats
// (the halls serve halal pepperoni), so they count as meat instead.
const PORK_WORDS = ['pork', 'lard', 'prosciutto', 'pancetta']
const GELATIN_WORDS = ['gelatin', 'gelatine']
const ALCOHOL_WORDS = [
  'wine', 'beer', 'rum', 'bourbon', 'brandy', 'sherry', 'liqueur', 'vodka', 'whiskey', 'whisky', 'sake', 'mirin',
]
const MEAT_WORDS = [
  'beef', 'chicken', 'turkey', 'lamb', 'veal', 'mutton', 'goat', 'duck', 'meat',
  'bacon', 'ham', 'pepperoni', 'salami', 'chorizo', 'sausage',
]
// For the halal diet, shrimp and prawns are fine and other shellfish, squid, and octopus are not (Zayan's call).
const HALAL_SHELLFISH_WORDS = ['shrimp', 'prawn']
const NOT_HALAL_SEAFOOD_WORDS = [
  'crab', 'lobster', 'crawfish', 'crayfish', 'clam', 'mussel', 'oyster', 'scallop', 'squid', 'calamari', 'octopus',
]
const ROOT_VEGETABLE_WORDS = [
  'onion', 'garlic', 'potato', 'carrot', 'beet', 'radish', 'turnip', 'ginger', 'leek', 'shallot', 'scallion',
]

/**
 * The listed words that appear as whole words in the text (so "ham" does not match "hamburger"),
 * ignoring goat cheese and goat milk, which are not meat (also written "Cheese Goat Chevre").
 */
function wordsFound(text: string, words: string[]): string[] {
  const withoutGoatDairy = text
    .replace(/\bgoat(?:'s)?\s+(cheese|milk)/gi, '$1')
    .replace(/\bcheese\s+goat\b/gi, 'cheese')
  return words.filter((word) => new RegExp(`\\b${word}(e?s)?\\b`, 'i').test(withoutGoatDairy))
}

// Neither counts as alcohol: vinegar made from wine has none left, and vanilla extract is a trace (Zayan's call).
const NOT_ALCOHOL = /\b(?:(?:rice\s+)?wine|sherry)\s+vinegar\b|\bvanilla\b/i

function withoutNonAlcohol(text: string): string {
  return text.replace(new RegExp(NOT_ALCOHOL.source, 'gi'), '')
}

/**
 * The dining halls name a meat substitute after the meat it stands in for, up to its own ingredients in brackets:
 * "Veg Ground Beef Beyond (Water, Yellow Pea Protein…)", "Veg Chicken Sub PAOW Vegan (…)". Only removed from dishes
 * labeled vegetarian, so a real meat ingredient in any other dish is still found.
 */
const MEAT_SUBSTITUTE = /\bveg(?:an|gie|etarian)?\s+[^,(]*/gi

/** Everything the diets care about, worked out once per dish. */
interface DishFacts {
  dish: Dish
  has: (trait: string) => boolean
  hasIngredients: boolean
  porkReasons: string[]
  hasGelatin: boolean
  alcohol: string[]
  /** Meat named in the ingredients only (vegetarian dishes may be named after meat, like "Vegan Ground Beef"). */
  meatInIngredients: string[]
  /** Meat named in the dish name or ingredients; for a dish labeled vegetarian, only in its ingredients. */
  meatAnywhere: string[]
  /**
   * The text searched for meat: the name and ingredients, or for a dish labeled vegetarian, its ingredients without
   * meat substitutes ("Vegan Ground Beef", made with "Veg Ground Beef Beyond", isn't beef).
   */
  meatText: string
  rootVegetables: string[]
  isVegetarian: boolean
  /** Shrimp or prawns named in the dish name or ingredients. */
  halalShellfish: string[]
  /** Other shellfish, squid, or octopus named in the dish name or ingredients (imitation crab is fish). */
  notHalalSeafood: string[]
}

function factsAbout(dish: Dish): DishFacts {
  const text = dish.ingredients ?? ''
  const has = (trait: string) => dish.traits.includes(trait)
  const pork = wordsFound(text, PORK_WORDS)
  const isVegetarian = has('Vegetarian') || has('Vegan')
  const meatText = isVegetarian ? text.replace(MEAT_SUBSTITUTE, '') : `${dish.name} ${text}`
  return {
    dish,
    has,
    hasIngredients: dish.ingredients !== null,
    porkReasons: has('Pork')
      ? ['Labeled as containing pork']
      : pork.length > 0
        ? [`Contains pork (${pork.join(', ')})`]
        : [],
    hasGelatin: has('Gelatin') || wordsFound(text, GELATIN_WORDS).length > 0,
    alcohol: wordsFound(withoutNonAlcohol(text), ALCOHOL_WORDS),
    meatInIngredients: wordsFound(isVegetarian ? meatText : text, MEAT_WORDS),
    meatAnywhere: wordsFound(meatText, MEAT_WORDS),
    meatText,
    rootVegetables: wordsFound(text, ROOT_VEGETABLE_WORDS),
    isVegetarian,
    halalShellfish: wordsFound(`${dish.name} ${text}`, HALAL_SHELLFISH_WORDS),
    notHalalSeafood: wordsFound(`${dish.name} ${text}`.replace(/\bimitation\s+crab/gi, ''), NOT_HALAL_SEAFOOD_WORDS),
  }
}

const ok = (...reasons: string[]): DietResult => ({ verdict: 'ok', reasons })
const check = (...reasons: string[]): DietResult => ({ verdict: 'check', reasons })
const avoid = (...reasons: string[]): DietResult => ({ verdict: 'avoid', reasons })

/**
 * Pork, gelatin, and alcohol, for the halal diets. EatSmart's "Alcohol" label is usually set by
 * wine vinegar, so the ingredients decide; the result is null when nothing rules the dish out.
 */
function checkPorkGelatinAlcohol(facts: DishFacts): { result: DietResult | null; note: string | null } {
  const reasons = [...facts.porkReasons]
  if (facts.hasGelatin) reasons.push('Contains gelatin')
  if (facts.alcohol.length > 0) reasons.push(`Contains alcohol (${facts.alcohol.join(', ')})`)
  if (reasons.length > 0) return { result: avoid(...reasons), note: null }
  if (!facts.has('Alcohol')) return { result: null, note: null }
  if (!facts.hasIngredients) return { result: check('Labeled as containing alcohol; no ingredient list'), note: null }
  if (!NOT_ALCOHOL.test(facts.dish.ingredients ?? '')) {
    return { result: check('Labeled as containing alcohol, but none found in the ingredients'), note: null }
  }
  return { result: null, note: 'Alcohol label is only from wine vinegar or vanilla' }
}

/** Shared by vegetarian and halal + vegetarian: no meat, no fish. */
function checkVegetarian(facts: DishFacts): DietResult {
  if (facts.hasGelatin) return avoid('Contains gelatin')
  if (facts.isVegetarian && facts.meatInIngredients.length > 0) {
    return check(`Labeled vegetarian, but ingredients mention ${facts.meatInIngredients.join(', ')}`)
  }
  if (facts.isVegetarian) return ok(facts.has('Vegan') ? 'Vegan' : 'Vegetarian')
  if (facts.meatAnywhere.length > 0) return avoid(`Contains ${facts.meatAnywhere.join(', ')}`)
  const seafood = ['Fish', 'Shellfish'].filter(facts.has)
  if (seafood.length > 0) return avoid(`Contains ${seafood.join(' and ').toLowerCase()}`)
  if (!facts.hasIngredients) return check('Not labeled vegetarian, and no ingredient list')
  return check('Not labeled vegetarian, but no meat found in ingredients')
}

function withNote(result: DietResult, note: string | null): DietResult {
  return note && result.verdict !== 'avoid' ? { ...result, reasons: [...result.reasons, note] } : result
}

const DIET_RULES: Record<Exclude<DietId, 'custom'>, (facts: DishFacts) => DietResult> = {
  halal(facts) {
    const { result, note } = checkPorkGelatinAlcohol(facts)
    if (result) return result
    if (facts.notHalalSeafood.length > 0) return avoid(`Contains ${facts.notHalalSeafood.join(', ')}`)
    if (facts.has('Halal')) return withNote(ok('Labeled halal'), note)
    if (facts.isVegetarian && facts.meatInIngredients.length > 0) {
      return check(`Labeled vegetarian, but ingredients mention ${facts.meatInIngredients.join(', ')}`)
    }
    if (facts.isVegetarian) return withNote(ok(facts.has('Vegan') ? 'Vegan' : 'Vegetarian'), note)
    if (facts.meatAnywhere.length > 0) return avoid(`Contains ${facts.meatAnywhere.join(', ')} not labeled halal`)
    // Fish, shrimp, and prawns are fine (Zayan's call); other seafood was ruled out above.
    if (facts.halalShellfish.length > 0) return withNote(ok(`Contains ${facts.halalShellfish.join(', ')}`), note)
    if (facts.has('Shellfish')) return check('Labeled shellfish, but not clearly shrimp or prawns')
    if (facts.has('Fish')) return withNote(ok('Fish'), note)
    if (!facts.hasIngredients) return check('Not labeled halal or vegetarian, and no ingredient list')
    return check('Not labeled halal or vegetarian, but no meat found in ingredients')
  },

  halalVegetarian(facts) {
    const { result, note } = checkPorkGelatinAlcohol(facts)
    return result ?? withNote(checkVegetarian(facts), note)
  },

  vegetarian: checkVegetarian,

  vegan(facts) {
    const animal = [
      ...facts.meatAnywhere,
      ...['Milk', 'Eggs', 'Fish', 'Shellfish'].filter(facts.has).map((trait) => trait.toLowerCase()),
      ...(facts.hasGelatin ? ['gelatin'] : []),
      ...wordsFound(facts.dish.ingredients ?? '', ['honey']),
    ]
    if (facts.has('Vegan')) {
      return animal.length > 0 ? check(`Labeled vegan, but contains ${animal.join(', ')}`) : ok('Vegan')
    }
    if (animal.length > 0) return avoid(`Contains ${animal.join(', ')}`)
    return check('Not labeled vegan')
  },

  jain(facts) {
    const notAllowed = [
      ...facts.meatAnywhere,
      ...['Eggs', 'Fish', 'Shellfish'].filter(facts.has).map((trait) => trait.toLowerCase()),
      ...(facts.hasGelatin ? ['gelatin'] : []),
    ]
    if (notAllowed.length > 0) return avoid(`Contains ${notAllowed.join(', ')}`)
    if (facts.has('Jain')) {
      return facts.rootVegetables.length > 0
        ? check(`Labeled Jain, but ingredients mention ${facts.rootVegetables.join(', ')}`)
        : ok('Labeled Jain')
    }
    if (facts.rootVegetables.length > 0) return avoid(`Contains root vegetables (${facts.rootVegetables.join(', ')})`)
    if (facts.isVegetarian) return check('Vegetarian, but not labeled Jain')
    return check('Not labeled Jain')
  },

  kosher(facts) {
    const reasons = [...facts.porkReasons]
    if (facts.has('Shellfish')) reasons.push('Contains shellfish')
    if (facts.hasGelatin) reasons.push('Contains gelatin')
    if (facts.meatAnywhere.length > 0 && facts.has('Milk')) reasons.push('Mixes meat and dairy')
    if (reasons.length > 0) return avoid(...reasons)
    if (facts.has('Kosher')) return ok('Labeled kosher')
    if (facts.meatAnywhere.length > 0) return avoid(`Contains ${facts.meatAnywhere.join(', ')} not labeled kosher`)
    if (facts.has('Fish')) return check('Fish, but not labeled kosher')
    if (facts.isVegetarian) return check('Vegetarian, but not labeled kosher')
    return check('Not labeled kosher')
  },

  none: () => ok('No diet restrictions'),
}

/** Words for beef, searched like the meat words. */
const BEEF_WORDS = ['beef', 'veal']

/** The "Build your own" food rules: what rules the dish out, and what can't be told from its label. */
function checkCustomFoods(facts: DishFacts, rules: CustomRules): { avoid: string[]; check: string[] } {
  const avoid: string[] = []
  const check: string[] = []
  const avoids = (food: CustomRules['avoidFoods'][number]) => rules.avoidFoods.includes(food)
  const { meatText } = facts
  const meat = facts.meatAnywhere

  if (avoids('pork')) avoid.push(...facts.porkReasons)
  if (avoids('beef')) {
    const beef = wordsFound(meatText, BEEF_WORDS)
    if (beef.length > 0) avoid.push(`Contains ${beef.join(', ')}`)
  }
  if (avoids('meat')) {
    if (meat.length > 0) avoid.push(`Contains ${meat.join(', ')}`)
    else if (!facts.isVegetarian && !facts.hasIngredients) check.push('Not labeled vegetarian, and no ingredient list')
  } else if (rules.meat !== 'any' && meat.length > 0 && !facts.isVegetarian) {
    const label = rules.meat === 'halal' ? 'Halal' : 'Kosher'
    if (!facts.has(label)) avoid.push(`Contains ${meat.join(', ')} not labeled ${rules.meat}`)
  }
  if (avoids('fish') && facts.has('Fish')) avoid.push('Contains fish')
  if (avoids('shellfish')) {
    const shellfish = [...facts.halalShellfish, ...facts.notHalalSeafood]
    if (shellfish.length > 0) avoid.push(`Contains ${shellfish.join(', ')}`)
    else if (facts.has('Shellfish')) avoid.push('Contains shellfish')
  }
  if (avoids('eggs') && facts.has('Eggs')) avoid.push('Contains eggs')
  if (avoids('milk') && facts.has('Milk')) avoid.push('Contains milk')
  if (avoids('gelatin') && facts.hasGelatin) avoid.push('Contains gelatin')
  if (avoids('alcohol')) {
    if (facts.alcohol.length > 0) avoid.push(`Contains alcohol (${facts.alcohol.join(', ')})`)
    else if (facts.has('Alcohol') && !NOT_ALCOHOL.test(facts.dish.ingredients ?? '')) {
      check.push('Labeled as containing alcohol, but none found in the ingredients')
    }
  }
  if (avoids('honey') && wordsFound(facts.dish.ingredients ?? '', ['honey']).length > 0) avoid.push('Contains honey')
  if (avoids('rootVegetables') && facts.rootVegetables.length > 0) {
    avoid.push(`Contains ${facts.rootVegetables.join(', ')}`)
  }
  return { avoid, check }
}

/** The "Build your own" verdict: every rule the viewer set, with every reason that applies. */
function checkCustomDiet(dish: Dish, rules: CustomRules): DietResult {
  const foods = checkCustomFoods(factsAbout(dish), rules)
  const others = checkTraitsWordsAndLimits(dish, rules)
  const avoidReasons = [...foods.avoid, ...others.avoid]
  if (avoidReasons.length > 0) return avoid(...avoidReasons)
  const checkReasons = [...foods.check, ...others.unknown]
  if (checkReasons.length > 0) return check(...checkReasons)
  return ok('Fits your rules')
}

/** The dish's verdict for this diet, with gluten-free and lactose settings applied on top. */
export function checkDish(dish: Dish, profile: DietProfile): DietResult {
  const dietResult =
    profile.diet === 'custom'
      ? checkCustomDiet(dish, profile.custom ?? NO_CUSTOM_RULES)
      : DIET_RULES[profile.diet](factsAbout(dish))
  const allergyReasons: string[] = []
  if (profile.glutenFree && (dish.traits.includes('Gluten') || dish.traits.includes('Wheat'))) {
    allergyReasons.push('Contains gluten')
  }
  if (profile.lactoseIntolerant && dish.traits.includes('Milk')) allergyReasons.push('Contains milk')
  if (allergyReasons.length === 0) return dietResult
  return avoid(...(dietResult.verdict === 'avoid' ? dietResult.reasons : []), ...allergyReasons)
}

/** Whether suggested plates should pick halal meat first: the halal diet, or a built diet that asks for it. */
export function prefersHalalMeat(profile: DietProfile): boolean {
  return profile.diet === 'halal' || (profile.diet === 'custom' && profile.custom?.meat === 'halal')
}

/**
 * The changes for picking another diet (a listed diet means its default). A personalized copy of a listed diet is
 * dropped on the way out, so Build your own never opens on someone's edited Halal; Build your own's own rules stay.
 */
export function switchDiet(profile: DietProfile, diet: DietId): Partial<DietProfile> {
  const leavingPersonalized = profile.diet === 'custom' && profile.customBasedOn !== undefined
  return {
    diet,
    customBasedOn: undefined,
    planId: undefined,
    ...((leavingPersonalized || activePlan(profile)) && { custom: NO_CUSTOM_RULES }),
  }
}

/** The diet's name for the top bar: a personalized diet is "Halal (yours)". */
export function dietLabel(profile: DietProfile): string {
  const plan = activePlan(profile)
  if (plan) return plan.name
  if (profile.diet === 'custom' && profile.customBasedOn) return `${findDiet(profile.customBasedOn)?.label} (yours)`
  return findDiet(profile.diet)?.label ?? ''
}

/** The most items the line under the Plan title shows before "+N more". */
const DIET_LINE_ITEMS = 4

/**
 * The line under the Plan title: the diet's name, then what it checks. A listed diet shows its description; a
 * personalized one only what was changed from its default; Build your own its rules. Allergies come last.
 */
export function dietLine(profile: DietProfile): { name: string; details: string } {
  const custom = profile.custom ?? NO_CUSTOM_RULES
  const allergies: RuleItem[] = [
    ...(profile.glutenFree ? [{ avoid: true, text: 'gluten' }] : []),
    ...(profile.lactoseIntolerant && !(profile.diet === 'custom' && custom.avoidFoods.includes('milk'))
      ? [{ avoid: true, text: 'milk' }]
      : []),
  ]
  const line = (name: string, items: RuleItem[], whenEmpty: string) => {
    const all = [...items, ...allergies]
    return { name, details: all.length > 0 ? formatRuleItems(all, DIET_LINE_ITEMS) : whenEmpty }
  }

  if (profile.diet !== 'custom') {
    const diet = findDiet(profile.diet)
    return line(diet?.label ?? '', [{ avoid: false, text: diet?.description ?? '' }], '')
  }
  const based = profile.customBasedOn
  if (based) {
    const changes = ruleChanges(custom, DIET_PRESETS[based])
    // A saved plan's name doesn't say what it started from, so its line does.
    if (activePlan(profile)) {
      return line(dietLabel(profile), [{ avoid: false, text: `${findDiet(based)?.label} base` }, ...changes], '')
    }
    return line(dietLabel(profile), changes, 'same as the default')
  }
  if (activePlan(profile)) return line(dietLabel(profile), ruleChanges(custom), 'no rules, so every dish is OK')
  return line('Your own diet', ruleChanges(custom), 'nothing set yet, so every dish is OK')
}

/** Checks every dish in a meal against the viewer's settings. */
export function applyDiet(hallMeal: HallMeal, profile: DietProfile): MealMenu {
  return {
    hall: hallMeal.hall,
    date: hallMeal.date,
    meal: hallMeal.meal,
    stations: hallMeal.stations.map((station) => ({
      stationName: station.stationName,
      items: station.dishes.map((dish) => ({ ...dish, ...checkDish(dish, profile) })),
    })),
  }
}
