import { describe, expect, it } from 'vitest'
import { NO_CUSTOM_RULES, parseCustomRules, parseLimit, sameRules, type CustomRules } from './customRules.ts'
import { DEFAULT_PROFILE, DIET_PRESETS, checkDish, dietLabel, dietLine, switchDiet } from './dietCheck.ts'
import type { Dish } from './menuTypes.ts'

function dish(name: string, traits: string[], ingredients: string, nutrition: Partial<Dish['nutrition']> = {}): Dish {
  return {
    name,
    category: '',
    traits,
    nutrition: {
      servingSize: '',
      calories: 300,
      proteinGrams: 10,
      carbsGrams: 15,
      fatGrams: 5,
      fiberGrams: 2,
      sodiumMg: 300,
      sugarGrams: 4,
      ...nutrition,
    },
    ingredients,
  }
}

function built(food: Dish, rules: Partial<CustomRules>) {
  return checkDish(food, { ...DEFAULT_PROFILE, diet: 'custom', custom: { ...NO_CUSTOM_RULES, ...rules } })
}

const beefStew = dish('Beef Stew', [], 'BEEF, POTATO, CARROT, WATER')
const halalBurger = dish('Halal Beef Burger', ['Halal'], 'HALAL BEEF, SALT')
const porkRibs = dish('BBQ Ribs', ['Pork'], 'PORK RIBS, SAUCE')
const veganChili = dish('Vegan Chili', ['Vegan', 'Vegetarian'], 'BEANS, TOMATO, ONION')
const gummies = dish('Gummy Bears', ['Gelatin'], 'SUGAR, GELATIN')

describe('Build your own diet', () => {
  it('makes a halal diet: no pork or gelatin, and meat only if labeled halal', () => {
    const halal = { avoidFoods: ['pork', 'gelatin', 'alcohol'] as CustomRules['avoidFoods'], meat: 'halal' as const }
    expect(built(halalBurger, halal).verdict).toBe('ok')
    expect(built(beefStew, halal).reasons).toEqual(['Contains beef not labeled halal'])
    expect(built(porkRibs, halal).verdict).toBe('avoid')
    expect(built(gummies, halal).verdict).toBe('avoid')
    expect(built(veganChili, halal).verdict).toBe('ok')
  })

  it('makes a Hindu (no beef) diet and a vegetarian one, without tripping on "Vegan Ground Beef"', () => {
    expect(built(halalBurger, { avoidFoods: ['beef'] }).verdict).toBe('avoid')
    expect(built(dish('Vegan Ground Beef', ['Vegan'], 'SOY PROTEIN'), { avoidFoods: ['beef', 'meat'] }).verdict).toBe('ok')
    expect(built(beefStew, { avoidFoods: ['meat'] }).verdict).toBe('avoid')
  })

  it('makes a Jain diet that rules out onion, garlic, and root vegetables', () => {
    expect(built(veganChili, { avoidFoods: ['meat', 'eggs', 'rootVegetables'] }).reasons).toEqual(['Contains onion'])
  })

  it('avoids dishes over a low-salt or low-carb limit and says why', () => {
    expect(built(dish('Fried Rice', [], 'RICE'), { maxSodiumMg: 600 }).verdict).toBe('ok')
    expect(built(dish('Fried Rice', [], 'RICE', { sodiumMg: 900 }), { maxSodiumMg: 600 }).reasons).toEqual([
      '900 mg sodium, over your 600 mg limit',
    ])
    expect(built(dish('Rice', [], 'RICE', { carbsGrams: 45 }), { maxCarbsGrams: 20 }).verdict).toBe('avoid')
    expect(built(dish('Cake', [], 'FLOUR', { sugarGrams: 30 }), { maxSugarGrams: 10 }).verdict).toBe('avoid')
  })

  it('says Check when a limit is set but the label has no number for it', () => {
    expect(built(dish('Rice', [], 'RICE', { sodiumMg: null }), { maxSodiumMg: 600 }).verdict).toBe('check')
  })

  it('avoids picked allergens and typed ingredients', () => {
    expect(built(dish('Tofu', ['Soy'], 'TOFU'), { avoidTraits: ['Soy'] }).reasons).toEqual(['Contains soy'])
    expect(built(dish('Risotto', [], 'RICE, MUSHROOMS'), { avoidWords: ['mushroom'] }).reasons).toEqual([
      'Contains mushroom',
    ])
  })

  it('only applies while Build your own is the picked diet', () => {
    const custom = { ...NO_CUSTOM_RULES, avoidFoods: ['beef'] as CustomRules['avoidFoods'] }
    expect(checkDish(halalBurger, { ...DEFAULT_PROFILE, diet: 'halal', custom }).verdict).toBe('ok')
  })

  it('shows a Build your own diet on the Plan line, with allergies last', () => {
    const profile = { ...DEFAULT_PROFILE, diet: 'custom' as const }
    expect(dietLine(profile)).toEqual({ name: 'Your own diet', details: 'nothing set yet, so every dish is OK' })
    const custom = { ...NO_CUSTOM_RULES, avoidFoods: ['beef', 'eggs'] as CustomRules['avoidFoods'], maxCarbsGrams: 20 }
    expect(dietLine({ ...profile, custom, glutenFree: true }).details).toBe('no beef, eggs · carbs ≤ 20 g · no gluten')
  })

  it('shows a listed diet with its description', () => {
    expect(dietLine(DEFAULT_PROFILE)).toEqual({
      name: 'Halal',
      details: 'Halal meat or vegetarian · no pork, gelatin, or alcohol',
    })
  })

  it('keeps the Plan line short when many rules are set', () => {
    const custom = {
      ...NO_CUSTOM_RULES,
      avoidFoods: ['pork', 'beef', 'fish', 'eggs', 'honey'] as CustomRules['avoidFoods'],
      maxSodiumMg: 600,
      maxCarbsGrams: 20,
    }
    expect(dietLine({ ...DEFAULT_PROFILE, diet: 'custom', custom }).details).toBe('no pork, beef, fish, eggs · +3 more')
  })

  it('rejects limits that are not whole numbers above 0', () => {
    expect(parseLimit('')).toEqual({ value: null, error: null })
    expect(parseLimit('600')).toEqual({ value: 600, error: null })
    expect(parseLimit('-5').error).not.toBeNull()
    expect(parseLimit('lots').error).not.toBeNull()
  })

  it('drops anything malformed when reading saved rules', () => {
    expect(
      parseCustomRules({ avoidFoods: ['pork', 'bogus'], meat: 'nope', avoidTraits: ['Soy', 'Bogus'], maxSodiumMg: -1 }),
    ).toEqual({ ...NO_CUSTOM_RULES, avoidFoods: ['pork'], avoidTraits: ['Soy'] })
  })

  it('starts a personalized diet from its preset, which agrees with the listed diet on common dishes', () => {
    for (const food of [beefStew, halalBurger, porkRibs, veganChili, gummies]) {
      const listed = checkDish(food, { ...DEFAULT_PROFILE, diet: 'halal' }).verdict
      expect(built(food, DIET_PRESETS.halal).verdict).toBe(listed)
    }
    expect(built(veganChili, DIET_PRESETS.jain).verdict).toBe('avoid')
    expect(built(dish('Cheese Pizza', ['Milk', 'Vegetarian'], 'CHEESE'), DIET_PRESETS.vegan).verdict).toBe('avoid')
  })

  it('names a personalized diet as yours, showing only what was changed', () => {
    const yours = {
      ...DEFAULT_PROFILE,
      diet: 'custom' as const,
      customBasedOn: 'halal' as const,
      custom: { ...DIET_PRESETS.halal, maxSodiumMg: 600 },
    }
    expect(dietLabel(yours)).toBe('Halal (yours)')
    expect(dietLine(yours)).toEqual({ name: 'Halal (yours)', details: 'sodium ≤ 600 mg' })
    const withoutFish = DIET_PRESETS.halalVegetarian.avoidFoods.filter((food) => food !== 'fish')
    const fishOk = {
      ...yours,
      customBasedOn: 'halalVegetarian' as const,
      custom: { ...DIET_PRESETS.halalVegetarian, avoidFoods: withoutFish },
    }
    expect(dietLine(fishOk).details).toBe('fish allowed')
    expect(dietLabel({ ...DEFAULT_PROFILE, diet: 'custom' })).toBe('Build your own')
  })

  it('drops a personalized copy when going back to a default, but keeps Build your own rules', () => {
    const personalized = { ...DEFAULT_PROFILE, diet: 'custom' as const, customBasedOn: 'halal' as const, custom: DIET_PRESETS.halal }
    expect(switchDiet(personalized, 'halal')).toEqual({ diet: 'halal', customBasedOn: undefined, custom: NO_CUSTOM_RULES })
    const ownRules = { ...DEFAULT_PROFILE, diet: 'custom' as const, custom: DIET_PRESETS.vegan }
    expect(switchDiet(ownRules, 'halal')).toEqual({ diet: 'halal', customBasedOn: undefined })
  })

  it("treats a diet's own rules picked in another order as unchanged, so it isn't marked as yours", () => {
    const reordered = { ...DIET_PRESETS.halal, avoidFoods: ['alcohol', 'pork', 'gelatin'] as CustomRules['avoidFoods'] }
    expect(sameRules(reordered, DIET_PRESETS.halal)).toBe(true)
    expect(sameRules({ ...DIET_PRESETS.halal, maxSodiumMg: 600 }, DIET_PRESETS.halal)).toBe(false)
  })
})
