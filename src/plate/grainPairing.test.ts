// Checks that real mains from the December menus get a grain that goes with them.

import { describe, expect, it } from 'vitest'
import type { MenuItem } from '../../shared/menuTypes.ts'
import { cuisineOf, grainFitsCuisine } from './grainPairing.ts'

const dish = (name: string, category = 'Starches'): MenuItem => ({
  name,
  category,
  traits: [],
  verdict: 'ok',
  reasons: [],
  ingredients: null,
  nutrition: null,
})

const fits = (grain: string, main: string, category?: string) =>
  grainFitsCuisine(dish(grain, category), cuisineOf(dish(main, 'Entrees')))

describe('cuisineOf', () => {
  it('reads the style from the main’s name', () => {
    expect(cuisineOf(dish('Thai Panang Curry w/ Chicken'))).toBe('asian')
    expect(cuisineOf(dish('Halal Chicken Curry Japanese'))).toBe('asian')
    expect(cuisineOf(dish('Paneer Butter Masala Jain'))).toBe('indian')
    expect(cuisineOf(dish('Halal Chicken Carnitas'))).toBe('mexican')
    expect(cuisineOf(dish('Taco-Seasoned Beef'))).toBe('mexican')
    expect(cuisineOf(dish('Halal Chicken Shawarma'))).toBe('middleEastern')
  })

  it('leaves mains without a clear style alone, wherever they are served', () => {
    expect(cuisineOf(dish('Cajun Salmon'))).toBeNull()
    expect(cuisineOf(dish('Grilled Chicken Breast'))).toBeNull()
    expect(cuisineOf(dish('Egg Patty'))).toBeNull()
  })
})

describe('grainFitsCuisine', () => {
  it('gives a curry or stir-fry rice or noodles, never bread, pasta, or potatoes', () => {
    expect(fits('Jasmine Rice', 'Thai Panang Curry w/ Chicken')).toBe(true)
    expect(fits('Udon Noodles', 'Jain Tofu Stir Fry Tropical')).toBe(true)
    expect(fits('Cornbread', 'Thai Panang Curry w/ Chicken', 'Breads')).toBe(false)
    expect(fits('Garlic Bread Sticks', 'Thai Panang Curry w/ Chicken', 'Breads')).toBe(false)
    expect(fits('Farfalle Pasta', 'Thai Panang Curry w/ Chicken')).toBe(false)
    expect(fits('Whipped Potatoes', 'Halal Chicken Curry Japanese')).toBe(false)
    expect(fits('Vegan Dirty Rice', 'Thai Panang Curry w/ Chicken')).toBe(false)
  })

  it('gives an Indian curry rice or naan', () => {
    expect(fits('Basmati Rice', 'Paneer Butter Masala Jain')).toBe(true)
    expect(fits('Naan', 'Jain Cauliflower Curry', 'Breads')).toBe(true)
    expect(fits('Hamburger Bun', 'Paneer Butter Masala Jain', 'Breads')).toBe(false)
  })

  it('gives a Mexican main rice or a tortilla, not a bun, rolls, or pilaf', () => {
    expect(fits('Cilantro Rice', 'Taco-Seasoned Beef')).toBe(true)
    expect(fits('6" Flour Tortilla', 'Halal Chicken Carnitas', 'Breads')).toBe(true)
    expect(fits('Crunchy Taco Shells', 'Black Bean Enchiladas', 'Breads')).toBe(true)
    expect(fits('Little Northern Bakehouse Hamburger Buns', 'Halal Chicken Carnitas', 'Breads')).toBe(false)
    expect(fits('Sister Schubert Rolls', 'Taco-Seasoned Beef', 'Breads')).toBe(false)
    expect(fits('Lentil Rice Pilaf', 'Halal Chicken Carnitas')).toBe(false)
  })

  it('gives shawarma rice or pita, not a brat bun or another entrée', () => {
    expect(fits('Pita Bread', 'Halal Chicken Shawarma', 'Breads')).toBe(true)
    expect(fits('Illinois-Grown White Rice', 'Halal Chicken Shawarma')).toBe(true)
    expect(fits('Sausage and Brat Bun', 'Halal Chicken Shawarma', 'Breads')).toBe(false)
    expect(fits('Quinoa Stuffed Portobello Mushroom', 'Halal Chicken Shawarma', 'Entrees')).toBe(false)
  })

  it('lets any grain go with a main that has no clear style', () => {
    expect(fits('Hamburger Bun', 'Grilled Chicken Breast', 'Breads')).toBe(true)
    expect(fits('Cornbread', 'BBQ Chicken Breast', 'Breads')).toBe(true)
  })
})
