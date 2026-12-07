import { describe, expect, it } from 'vitest'
import { checkDish, DEFAULT_PROFILE, type DietId, type DietProfile } from './dietCheck.ts'

function dish(name: string, traits: string[], ingredients: string | null) {
  return { name, category: '', traits, nutrition: null, ingredients }
}

/** Zayan's default: halal, with no allergy settings. */
function checkDiet(name: string, traits: string[], ingredients: string | null) {
  return checkDish(dish(name, traits, ingredients), DEFAULT_PROFILE)
}

function verdict(diet: DietId, name: string, traits: string[], ingredients: string | null, extra: Partial<DietProfile> = {}) {
  return checkDish(dish(name, traits, ingredients), { ...DEFAULT_PROFILE, ...extra, diet }).verdict
}

describe('halal (the default)', () => {
  it('accepts dishes labeled halal', () => {
    expect(checkDiet('Halal Beef Burger', ['Halal'], 'Ground Beef.').verdict).toBe('ok')
  })

  it('accepts halal pepperoni, since pepperoni is not always pork', () => {
    expect(checkDiet('Halal Pepperoni Thin Crust Pizza', ['Halal'], 'BEEF PEPPERONI, CHEESE').verdict).toBe('ok')
  })

  it('accepts vegetarian dishes with no meat in the ingredients', () => {
    expect(checkDiet('Cornbread', ['Eggs', 'Vegetarian'], 'FLOUR, CORN MEAL, EGG').verdict).toBe('ok')
  })

  it('does not flag vegan dishes whose names mention meat', () => {
    expect(checkDiet('Vegan Ground Beef', ['Vegan'], 'SOY PROTEIN, WATER').verdict).toBe('ok')
  })

  it("ignores EatSmart's alcohol label when it only comes from wine vinegar or vanilla", () => {
    const salad = checkDiet('Black-Eyed Pea Salad', ['Alcohol', 'Vegan'], 'PEAS, RED WINE VINEGAR, OIL')
    expect(salad.verdict).toBe('ok')
    expect(salad.reasons).toContain('Alcohol label is only from wine vinegar or vanilla')
    expect(checkDiet('Cookies', ['Alcohol', 'Vegan'], 'FLOUR, SUGAR, vanilla extract').verdict).toBe('ok')
  })

  it('avoids real alcohol even when wine vinegar is also listed', () => {
    const result = checkDiet('Seafood Salad', ['Alcohol', 'Fish'], 'POLLOCK, MIRIN WINE, SAKE, RICE WINE VINEGAR')
    expect(result.verdict).toBe('avoid')
    expect(result.reasons).toEqual(['Contains alcohol (wine, sake, mirin)'])
  })

  it("asks to check an alcohol label the ingredients don't explain", () => {
    expect(checkDiet('Assorted Muffins', ['Alcohol', 'Vegetarian'], 'FLOUR, SUGAR, EGGS').verdict).toBe('check')
    expect(checkDiet("Don's Pasta Salad", ['Alcohol', 'Vegetarian'], null).verdict).toBe('check')
  })

  it('avoids dishes EatSmart labels as containing pork, even without ingredients', () => {
    const result = checkDiet('Seasoned Ground Pork', ['Pork', 'Sulfites'], null)
    expect(result).toEqual({ verdict: 'avoid', reasons: ['Labeled as containing pork'] })
  })

  it('avoids pork, gelatin, and alcohol found in the ingredients, even on halal dishes', () => {
    expect(checkDiet('Ham Sandwich', ['Halal'], 'BREAD, PORK').verdict).toBe('avoid')
    expect(checkDiet('Fruit Cup', ['Vegetarian'], 'FRUIT, GELATIN').verdict).toBe('avoid')
    expect(checkDiet('Chicken Marsala', ['Halal'], 'CHICKEN, MARSALA WINE').verdict).toBe('avoid')
  })

  it('does not treat wine vinegar or hamburger buns as alcohol or pork', () => {
    expect(checkDiet('Salad', ['Vegan'], 'GREENS, RED WINE VINEGAR').verdict).toBe('ok')
    expect(checkDiet('Hamburger Bun', ['Vegan'], 'FLOUR, WATER').verdict).toBe('ok')
  })

  it('avoids meat that is not labeled halal, using the dish name when there are no ingredients', () => {
    expect(checkDiet('Beef Chili', ['Soy'], 'WATER, COOKED GROUND BEEF').verdict).toBe('avoid')
    expect(checkDiet('Beef Meatballs', [], null).verdict).toBe('avoid')
  })

  it('avoids dishes EatSmart labels as containing gelatin', () => {
    expect(checkDiet("S'mores Bars", ['Gelatin', 'Milk'], null).verdict).toBe('avoid')
  })

  it('does not count goat cheese as meat', () => {
    expect(checkDiet('Pesto Goat Cheese', ['Milk', 'Vegetarian'], 'GOAT CHEESE, BASIL, OLIVE OIL').verdict).toBe('ok')
  })

  it('asks to check a vegetarian label that disagrees with the ingredients', () => {
    expect(checkDiet('Vegetable Soup', ['Vegetarian'], 'WATER, CHICKEN BROTH').verdict).toBe('check')
  })

  it('accepts fish, but not fish cooked with alcohol', () => {
    expect(checkDiet('Tuna Salad', ['Fish'], 'TUNA, MAYONNAISE').verdict).toBe('ok')
    expect(checkDiet('Salmon', ['Fish'], 'SALMON, WHITE WINE').verdict).toBe('avoid')
    expect(checkDiet('Grillworks BBQ Sauce', ['Alcohol', 'Fish'], 'TOMATO, VINEGAR, WINE').verdict).toBe('avoid')
  })

  it('accepts shrimp and prawns, but not cooked with alcohol', () => {
    expect(checkDiet('Shrimp Stir Fry', ['Shellfish'], 'SHRIMP, RICE').verdict).toBe('ok')
    expect(checkDiet('Garlic Prawns', ['Shellfish'], 'PRAWNS, GARLIC, BUTTER').verdict).toBe('ok')
    expect(checkDiet('Shrimp Scampi', ['Shellfish'], 'SHRIMP, WHITE WINE, BUTTER').verdict).toBe('avoid')
  })

  it('avoids other shellfish, squid, and octopus, even when labeled halal', () => {
    expect(checkDiet('Crab Cakes', ['Shellfish'], 'CRAB MEAT, BREADCRUMBS').verdict).toBe('avoid')
    expect(checkDiet('Fried Calamari', [], null).verdict).toBe('avoid')
    expect(checkDiet('Seafood Paella', ['Halal', 'Shellfish'], 'RICE, SHRIMP, MUSSELS, CHICKEN').verdict).toBe('avoid')
  })

  it('treats imitation crab as fish', () => {
    expect(checkDiet('California Roll', ['Fish'], 'RICE, IMITATION CRAB (POLLOCK), AVOCADO').verdict).toBe('ok')
  })

  it('asks to check unidentified shellfish and unlabeled dishes', () => {
    expect(checkDiet('Seafood Medley', ['Shellfish'], null).verdict).toBe('check')
    expect(checkDiet('Caesar Salad', [], 'ROMAINE, DRESSING').verdict).toBe('check')
  })
})

describe('other diets', () => {
  const vegan = ['Vegan', 'Vegetarian']

  it('halal + vegetarian rules out all meat and fish, as well as gelatin and alcohol', () => {
    expect(verdict('halalVegetarian', 'Halal Beef Burger', ['Halal'], 'Ground Beef.')).toBe('avoid')
    expect(verdict('halalVegetarian', 'Tuna Salad', ['Fish'], 'TUNA, MAYONNAISE')).toBe('avoid')
    expect(verdict('halalVegetarian', 'Pasta Salad', ['Vegetarian'], 'PASTA, WHITE WINE')).toBe('avoid')
    expect(verdict('halalVegetarian', 'Pea Salad', ['Alcohol', 'Vegan'], 'PEAS, RED WINE VINEGAR')).toBe('ok')
  })

  it('vegetarian allows wine but not meat, fish, or gelatin', () => {
    expect(verdict('vegetarian', 'Pasta Salad', ['Alcohol', 'Vegetarian'], 'PASTA, WHITE WINE')).toBe('ok')
    expect(verdict('vegetarian', 'Halal Herb Grilled Chicken', ['Halal'], 'CHICKEN THIGHS')).toBe('avoid')
    expect(verdict('vegetarian', 'Cod', ['Fish'], 'COD, BUTTER')).toBe('avoid')
    expect(verdict('vegetarian', 'Fruit Cup', [], 'FRUIT, GELATIN')).toBe('avoid')
  })

  it('vegan rules out milk, eggs, and honey even on vegetarian dishes', () => {
    expect(verdict('vegan', 'Herb Roasted Cauliflower', vegan, 'CAULIFLOWER, OIL')).toBe('ok')
    expect(verdict('vegan', 'Cornbread', ['Eggs', 'Milk', 'Vegetarian'], 'FLOUR, EGG, MILK')).toBe('avoid')
    expect(verdict('vegan', 'Granola', ['Vegetarian'], 'OATS, HONEY')).toBe('avoid')
    expect(verdict('vegan', 'Plain Rice', [], 'RICE, WATER')).toBe('check')
  })

  it('jain rules out eggs and root vegetables, and trusts the Jain label', () => {
    expect(verdict('jain', 'Jain Tofu Stir Fry', ['Jain', 'Vegan'], 'TOFU, PEPPERS')).toBe('ok')
    expect(verdict('jain', 'Seasoned Potatoes', ['Vegetarian'], 'POTATOES, OIL')).toBe('avoid')
    expect(verdict('jain', 'Sauteed Peppers & Onions', vegan, 'PEPPERS, ONIONS')).toBe('avoid')
    expect(verdict('jain', 'Scrambled Eggs', ['Eggs', 'Vegetarian'], 'EGGS')).toBe('avoid')
    expect(verdict('jain', 'Steamed Broccoli', vegan, 'BROCCOLI')).toBe('check')
  })

  it('kosher trusts the kosher label and rules out pork, shellfish, and meat with dairy', () => {
    expect(verdict('kosher', 'Kosher Chicken', ['Kosher'], 'CHICKEN')).toBe('ok')
    expect(verdict('kosher', 'Shrimp', ['Shellfish'], 'SHRIMP')).toBe('avoid')
    expect(verdict('kosher', 'Cheeseburger', ['Halal', 'Milk'], 'BEEF, CHEDDAR CHEESE')).toBe('avoid')
    expect(verdict('kosher', 'Beef Chili', [], 'BEEF, BEANS')).toBe('avoid')
    expect(verdict('kosher', 'Steamed Broccoli', vegan, 'BROCCOLI')).toBe('check')
  })

  it('no restrictions accepts everything, including pork', () => {
    expect(verdict('none', 'Pulled Pork', ['Pork'], 'PORK')).toBe('ok')
  })
})

describe('allergy settings', () => {
  it('gluten-free rules out wheat and gluten on top of any diet', () => {
    expect(verdict('none', 'Pita Bread', ['Gluten', 'Wheat', 'Vegan'], 'WHEAT FLOUR', { glutenFree: true })).toBe('avoid')
    expect(verdict('vegan', 'Brown Rice', ['Vegan'], 'BROWN RICE', { glutenFree: true })).toBe('ok')
  })

  it('lactose intolerant rules out dishes labeled with milk', () => {
    const result = checkDish(
      { name: 'Three Cheese Pizza', category: '', traits: ['Milk', 'Vegetarian'], nutrition: null, ingredients: 'CHEESE' },
      { diet: 'halal', glutenFree: false, lactoseIntolerant: true },
    )
    expect(result).toEqual({ verdict: 'avoid', reasons: ['Contains milk'] })
  })

  it('keeps the diet reasons when both the diet and an allergy rule a dish out', () => {
    const result = checkDish(
      { name: 'Ham and Cheese', category: '', traits: ['Pork', 'Milk'], nutrition: null, ingredients: 'HAM, CHEESE' },
      { diet: 'halal', glutenFree: false, lactoseIntolerant: true },
    )
    expect(result.reasons).toEqual(['Labeled as containing pork', 'Contains milk'])
  })
})

// Ingredient text copied from Ike, ISR, and PAR menus of 2026-12-04 to 2026-12-07.
describe('meat substitutes named after meat', () => {
  const vegan = ['Soy', 'Vegan', 'Vegetarian']
  const fajitas = 'Veg Chicken Sub PAOW Vegan (Water, Soy Protein Concentrate, Salt), Peppers Bell Red, Onion Yellow'
  const mapoTofu = 'Tofu Firm, Veg Ground Beef Beyond (Water, Yellow Pea Protein, Expeller-Pressed Canola Oil), Soy Sauce'
  const dirtyRice = 'Rice White Cahokia, Veg Sausage Crumble Chorizo (Vital wheat gluten, filtered water), Celery'
  const nuggets = 'Veg Chicken Nuggets Vegetarian (Water, Wheat Gluten, Soy Protein Isolate)'

  it('are OK for halal, so they can be picked as a main', () => {
    expect(checkDiet('Plant-Based Chicken Fajitas', vegan, fajitas).verdict).toBe('ok')
    expect(checkDiet('Mapo Tofu w/ Plant-Based Crumbles', vegan, mapoTofu).verdict).toBe('ok')
    expect(checkDiet('Vegan Dirty Rice', vegan, dirtyRice).verdict).toBe('ok')
    const quinoaBowl = `Grain Dry Quinoa (Quinoa), ${fajitas}`
    expect(checkDiet("Chick'n Blueberry Garbanzo Quinoa Bowl", vegan, quinoaBowl).verdict).toBe('ok')
  })

  it('are OK for vegan, vegetarian, and Jain, even with meat in the dish name', () => {
    for (const diet of ['vegan', 'vegetarian', 'halalVegetarian'] as const) {
      expect(verdict(diet, 'Plant-Based Chicken Nuggets', vegan, nuggets)).toBe('ok')
    }
    expect(verdict('jain', 'Plant-Based Chicken Nuggets', vegan, nuggets)).not.toBe('avoid')
  })

  it('still catches real meat in a dish labeled vegetarian, and in any dish not labeled vegetarian', () => {
    const wrap = 'Vegan Mayonnaise (Oil, Water), Chicken Breast, Lettuce'
    expect(checkDiet('Veggie Wrap', ['Vegetarian'], wrap).verdict).toBe('check')
    expect(checkDiet('Veg Chicken Bowl', [], 'Veg Chicken Sub PAOW Vegan (Water, Soy)').verdict).toBe('avoid')
    expect(checkDiet('Herb Grilled Chicken', [], 'CHICKEN THIGHS, SALT').verdict).toBe('avoid')
  })
})

describe('goat cheese', () => {
  it('written "Cheese Goat Chevre" is cheese, not goat meat', () => {
    const pesto = 'Basil, Olive Oil, Cheese Goat Chevre (Pasteurized Goat\'s Milk, Sea Salt, Bacterial Cultures)'
    expect(checkDiet('Pesto Goat Cheese', ['Milk', 'Vegetarian'], pesto).verdict).toBe('ok')
  })
})
