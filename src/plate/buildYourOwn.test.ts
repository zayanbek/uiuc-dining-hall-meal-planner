// Stations modeled on real menus from October 2026.

import { describe, expect, it } from 'vitest'
import type { MenuItem, StationMenu, Verdict } from '../../shared/menuTypes.ts'
import { buildYourOwnInfo, findCombos, isBarHeader, partRole } from './buildYourOwn.ts'
import { plateOptions, plateTotals, suggestPlate } from './suggestPlate.ts'

function dish(
  name: string,
  category: string,
  protein: number | null,
  { traits = [] as string[], verdict = 'ok' as Verdict, ingredients = 'INGREDIENTS' as string | null } = {},
): MenuItem {
  return {
    name,
    category,
    traits,
    verdict,
    reasons: [],
    ingredients,
    nutrition: protein === null ? BAR_HEADER_NUTRITION : { ...SERVING, proteinGrams: protein },
  }
}

// Bar header dishes come from EatSmart with a serving size but no numbers.
const BAR_HEADER_NUTRITION = {
  servingSize: 'Serving (113g)',
  calories: null,
  proteinGrams: null,
  carbsGrams: null,
  fatGrams: null,
  fiberGrams: null,
}
const SERVING = { servingSize: '1 serving', calories: 100, carbsGrams: 10, fatGrams: 2, fiberGrams: 1 }

const bibimbap: StationMenu = {
  stationName: 'Fusion 48',
  items: [
    dish('Bi Bim Bap Bar', 'Entrees', null, { ingredients: null, verdict: 'check' }),
    dish('Jasmine Rice', 'Starches', 4, { traits: ['Vegan'] }),
    dish('Halal Sliced Beef Strips', 'Proteins', 20, { traits: ['Halal'] }),
    dish('Jain Tofu Baked w/ Peppers', 'Proteins', 12, { traits: ['Vegan', 'Jain'] }),
    dish('Spring Mix Leafy Greens', 'Vegetables', 1, { traits: ['Vegan'] }),
    dish('Gochujang Sauce', 'Sauces', 0, { traits: ['Vegan'] }),
  ],
}

const tacos: StationMenu = {
  stationName: 'Inclusive Solutions Kitchen at ISR',
  items: [
    dish('6" Yellow Corn Tortilla', 'Breads', 2, { traits: ['Vegan'] }),
    dish('Halal Yucatecan Chicken', 'Entrees', 25, { traits: ['Halal'] }),
    dish('Taco Veg Toppings w/ Plant-Based Cheeze', 'Dressings & Condiments', 0, { traits: ['Vegan'] }),
    dish('Whole Fresh Fruit', 'Fruits', 1, { traits: ['Vegan'] }),
  ],
}

const ordinaryStation: StationMenu = {
  stationName: 'Grains & Greens',
  items: [
    dish('Lentil Soup', 'Soups', 9),
    dish('Spelt', 'Starches', 5),
    dish('Smoked Hummus', 'Salads & Salad Bar', 3),
  ],
}

describe('build-your-own stations', () => {
  it('spots bar header dishes, but not dessert bars with real nutrition', () => {
    expect(isBarHeader(bibimbap.items[0])).toBe(true)
    expect(isBarHeader(dish('Blueberry Crumble Dessert Bar', 'Desserts', 3))).toBe(false)
  })

  it('sorts parts into base, protein, toppings, and sauces', () => {
    expect(bibimbap.items.slice(1).map(partRole)).toEqual(['base', 'protein', 'protein', 'topping', 'sauce'])
    expect(partRole(tacos.items[2])).toBe('topping')
  })

  it('never uses a salad as the base, even a noodle salad', () => {
    expect(partRole(dish('Dang Cold Noodle Salad w/ Peanuts', 'Salads & Salad Bar', 6))).toBe('other')
    expect(partRole(dish('Carrot Slaw', 'Salads & Salad Bar', 1))).not.toBe('base')
  })

  it('names labeled bars after their header, and spots unlabeled taco and burger stations', () => {
    expect(buildYourOwnInfo(bibimbap)?.comboName).toBe('Bi Bim Bap Bar')
    expect(buildYourOwnInfo(tacos)).toMatchObject({ comboName: 'Tacos', header: null })
    const burgers: StationMenu = {
      stationName: 'Abbondante Grill',
      items: [
        dish('Hamburger Bun', 'Breads', 4),
        dish('Turkey Burgers', 'Entrees', 22),
        dish('Sliced Tomatoes', 'Toppings', 0),
      ],
    }
    expect(buildYourOwnInfo(burgers)?.comboName).toBe('Burger')
    expect(buildYourOwnInfo(ordinaryStation)).toBeNull()
  })

  it('assembles a combo from dishes the diet allows, with halal meat first', () => {
    const [combo] = findCombos([bibimbap, ordinaryStation], true, () => 0.99)
    expect(combo).toMatchObject({ name: 'Bi Bim Bap Bar', stationName: 'Fusion 48' })
    expect(combo.base.name).toBe('Jasmine Rice')
    expect(combo.protein.name).toBe('Halal Sliced Beef Strips')
    expect(combo.topping?.name).toBe('Spring Mix Leafy Greens')
    expect(combo.sauce?.name).toBe('Gochujang Sauce')
  })

  it('builds tacos on tortillas, even when the station also serves rice', () => {
    const tacosWithRice: StationMenu = { ...tacos, items: [dish('Cilantro Rice', 'Starches', 3), ...tacos.items] }
    for (const pickNumber of [0, 0.5, 0.99]) {
      const [combo] = findCombos([tacosWithRice], true, () => pickNumber)
      expect(combo.base.name).toBe('6" Yellow Corn Tortilla')
    }
  })

  it('offers no combo when the base is not allowed', () => {
    const noTortillas: StationMenu = {
      ...tacos,
      items: tacos.items.map((item) => (item.category === 'Breads' ? { ...item, verdict: 'avoid' as Verdict } : item)),
    }
    expect(findCombos([noTortillas], true, () => 0)).toEqual([])
  })
})

describe('plates built around a combo', () => {
  const menu = { hall: 'isr' as const, date: '2026-10-26', meal: 'Lunch' as const, stations: [tacos, ordinaryStation] }
  const options = plateOptions(menu)
  const [combo] = findCombos(menu.stations, true, () => 0)

  it('starts from the combo and fills in the rest of the plate', () => {
    const plate = suggestPlate(options, true, () => 0, 30, combo)
    const label = 'Tacos at Inclusive Solutions Kitchen at ISR'
    expect(plate.filter((slot) => slot.combo === label).map((slot) => [slot.group, slot.option.item.name])).toEqual([
      ['grain', '6" Yellow Corn Tortilla'],
      ['protein', 'Halal Yucatecan Chicken'],
      ['extra', 'Taco Veg Toppings w/ Plant-Based Cheeze'],
    ])
    expect(plate.some((slot) => slot.group === 'fruit' && slot.option.item.name === 'Whole Fresh Fruit')).toBe(true)
    // Totals add up every part, including the toppings.
    const proteinOfEveryPart = plate.reduce((sum, slot) => sum + (slot.option.item.nutrition?.proteinGrams ?? 0), 0)
    expect(plateTotals(plate).proteinGrams).toBe(proteinOfEveryPart)
  })

  it('never offers the bar header itself as a dish, even when a diet marks it OK', () => {
    const headerMarkedOk = { ...bibimbap, items: bibimbap.items.map((item) => ({ ...item, verdict: 'ok' as Verdict })) }
    const names = plateOptions({ ...menu, stations: [headerMarkedOk] }).map((option) => option.item.name)
    expect(names).not.toContain('Bi Bim Bap Bar')
  })
})
