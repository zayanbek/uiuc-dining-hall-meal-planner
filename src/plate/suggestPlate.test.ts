import { describe, expect, it } from 'vitest'
import type { MealMenu, MenuItem, Verdict } from '../../shared/menuTypes.ts'
import { foodGroup } from './foodGroups.ts'
import { mainChoices } from './mainChoices.ts'
import {
  ADD_DISH_LABEL,
  choicesInGroup,
  dishLabel,
  emptySectionText,
  grainIsInMain,
  hasRealisticServing,
  plateOptions,
  plateTotals,
  sameDishes,
  servingsText,
  suggestPlate,
  swapChoices,
} from './suggestPlate.ts'

function dish(
  name: string,
  category: string,
  protein: number,
  traits: string[] = [],
  verdict: Verdict = 'ok',
): MenuItem {
  return {
    name,
    category,
    traits,
    verdict,
    reasons: [],
    ingredients: null,
    nutrition: {
      servingSize: '1 serving',
      calories: 100,
      proteinGrams: protein,
      carbsGrams: 10,
      fatGrams: 2,
      fiberGrams: 1,
    },
  }
}

const dinner: MealMenu = {
  hall: 'isr',
  date: '2026-10-14',
  meal: 'Dinner',
  stations: [
    {
      stationName: 'Grillworks',
      items: [
        dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal']),
        dish('Beef Chili', 'Soups', 16, [], 'avoid'),
        dish('Brown Rice', 'Starches', 4, ['Vegan']),
        dish('Herb Roasted Cauliflower', 'Vegetables', 2, ['Vegan']),
        dish('Red Kidney Beans', 'Vegetables', 2, ['Vegan']),
        dish('Fresh Pineapple', 'Fruits', 0, ['Vegan']),
      ],
    },
    {
      stationName: 'Saporito Pasta',
      items: [
        dish('Toasted Chickpeas', 'Appetizers & Sides', 12, ['Vegan']),
        dish('Steamed Broccoli Florets', 'Vegetables', 5, ['Vegan']),
        dish('Brown Rice', 'Starches', 4, ['Vegan']),
      ],
    },
  ],
}

const alwaysFirst = () => 0

/** A one-station menu, for adding a few dishes to the options. */
const stationOf = (items: MenuItem[]): MealMenu => ({ ...dinner, stations: [{ stationName: 'Grillworks', items }] })

describe('foodGroup', () => {
  it('sorts dishes by category, name, and protein', () => {
    expect(foodGroup(dish('Brown Rice', 'Starches', 4))).toBe('grain')
    expect(foodGroup(dish('Halal Butter Chicken', 'Entrees', 25))).toBe('protein')
    expect(foodGroup(dish('Squash Gratin', 'Entrees', 4))).toBe('vegetable')
    expect(foodGroup(dish('Fresh Pasta', 'None', 16))).toBe('protein')
    expect(foodGroup(dish('Penne Pasta', 'None', 6))).toBe('grain')
    expect(foodGroup(dish('Crispy Thai-Style Vegetable Potstickers', 'None', 1))).toBe('grain')
    expect(foodGroup(dish('Tuna Salad', 'Salads & Salad Bar', 18))).toBe('protein')
    expect(foodGroup(dish('Scrambled Eggs', 'Entrees', 9))).toBe('protein')
    expect(foodGroup(dish('Vegetarian Sausage Patties', 'Entrees', 8))).toBe('protein')
    expect(foodGroup(dish('Vegetable Egg Rolls', 'None', 4))).toBe('grain')
    expect(foodGroup(dish('Farro', 'Salads & Salad Bar', 3))).toBe('grain')
    expect(foodGroup(dish("Don's Pasta Salad", 'Salads & Salad Bar', 4))).toBe('grain')
  })

  it('keeps sweets, dips, and garnishes off the main plate', () => {
    expect(foodGroup(dish('Assorted Donuts', 'Breads', 3))).toBe('extra')
    expect(foodGroup(dish('Assorted Danishes', 'Breads', 4))).toBe('extra')
    expect(foodGroup(dish('Red Pepper Hummus', 'Salads & Salad Bar', 3))).toBe('extra')
    expect(foodGroup(dish('Jalapeño Peppers', 'Vegetables', 0))).toBe('extra')
    expect(foodGroup(dish('Sliced Scallions', 'Vegetables', 0))).toBe('extra')
    expect(foodGroup(dish('Herb Roasted Cauliflower', 'Vegetables', 2))).toBe('vegetable')
  })

  it('makes every soup an extra, never a grain, vegetable, or protein', () => {
    // Real names and categories from the Dec 4–6 menus.
    expect(foodGroup(dish('Chicken Noodle Soup', 'Soups', 8))).toBe('extra')
    expect(foodGroup(dish('Chicken Dumpling Soup', 'Soups', 6))).toBe('extra')
    expect(foodGroup(dish('Vegetable Soup', 'Soups', 0))).toBe('extra')
    expect(foodGroup(dish('Beef Barley Soup', 'Soups', 6))).toBe('extra')
    expect(foodGroup(dish('Beef Chili', 'Soups', 16))).toBe('extra')
    expect(foodGroup(dish('New England Clam Chowder', 'Soups', 7))).toBe('extra')
    expect(foodGroup(dish('Halal Congee Rice Soup', 'Starches', 0))).toBe('extra')
    // Stews filed as entrées are still mains.
    expect(foodGroup(dish('Lentil and Barley Stew', 'Entrees', 6))).not.toBe('extra')
  })

  it('makes beans filed as starches vegetables, but keeps lentils with rice a grain', () => {
    // Real names and categories from the Dec 4–6 menus.
    expect(foodGroup(dish('Black Beans', 'Starches', 0))).toBe('vegetable')
    expect(foodGroup(dish('Pinto Beans', 'Starches', 7))).toBe('vegetable')
    expect(foodGroup(dish('Red Kidney Beans', 'Starches', 2))).toBe('vegetable')
    expect(foodGroup(dish('Smoked Red Beans', 'Starches', 11))).toBe('vegetable')
    expect(foodGroup(dish('Toasted Chickpeas', 'Starches', 12))).toBe('vegetable')
    expect(foodGroup(dish('Lentil Rice Pilaf', 'Starches', 7))).toBe('grain')
    expect(foodGroup(dish('Mirin-Seasoned Lentils & Brown Rice', 'Starches', 13))).toBe('grain')
  })

  it('makes sweet potatoes and big vegetable sides vegetables, but keeps white potatoes grains', () => {
    // Real names and categories from ISR's Dec 8 dinner: Fried Kale is a pound with 21 g protein.
    expect(foodGroup(dish('Fried Kale', 'None', 21))).toBe('vegetable')
    expect(foodGroup(dish('Mashed Sweet Potatoes', 'Starches', 0))).toBe('vegetable')
    expect(foodGroup(dish('Sweet Potato Fries', 'None', 2))).toBe('vegetable')
    expect(foodGroup(dish('Mashed Potatoes', 'Starches', 3))).toBe('grain')
    expect(foodGroup(dish('French Fries', 'None', 3))).toBe('grain')
    // Mains stay mains.
    expect(foodGroup(dish('Eggplant Parmesan', 'Entrees', 15))).toBe('protein')
    expect(foodGroup(dish('Kale Salad with Chicken', 'None', 20))).toBe('protein')
  })

  it('makes dessert salads extras, but keeps sweet vegetables as vegetables', () => {
    const withIngredients = (item: MenuItem, ingredients: string): MenuItem => ({ ...item, ingredients })
    // Real ingredient text from the menu, shortened.
    const fiveCup = withIngredients(
      dish('Five Cup Salad', 'Salads & Salad Bar', 2),
      'Sour Cream, Pineapple Canned Tidbits, Coconut Shredded Sweetened Flake, Marshmallows, Miniature (Corn Syrup)',
    )
    const bakedBeans = withIngredients(dish('Baked Beans', 'Vegetables', 6), 'Prepared Navy Beans, Brown Sugar')
    const cucumber = withIngredients(dish('Cucumber & Onion Salad', 'Salads & Salad Bar', 1), 'Cucumbers, Sugar')
    expect(foodGroup(fiveCup)).toBe('extra')
    expect(foodGroup(bakedBeans)).toBe('vegetable')
    expect(foodGroup(cucumber)).toBe('vegetable')
  })
})

describe('suggestPlate', () => {
  const options = plateOptions(dinner)

  it('only uses OK dishes, listed once with every station that serves them', () => {
    expect(options.map((option) => option.item.name)).not.toContain('Beef Chili')
    expect(options.find((option) => option.item.name === 'Brown Rice')?.stations).toEqual([
      'Grillworks',
      'Saporito Pasta',
    ])
  })

  it('fills a protein, a grain, two vegetables, and a fruit, choosing halal meat first', () => {
    const plate = suggestPlate(options, true, alwaysFirst)
    expect(plate.slice(0, 5).map((slot) => slot.group)).toEqual(['protein', 'grain', 'vegetable', 'vegetable', 'fruit'])
    expect(plate[0].option.item.name).toBe('Halal Herb Grilled Chicken')
    expect(new Set(plate.map((slot) => slot.option.item.name)).size).toBe(plate.length)
  })

  it('only prefers halal meat when asked to', () => {
    // Picking the last choice: halal meat only when preferred, otherwise any protein-rich main (the stir fry).
    const withStirFry = [...options, ...plateOptions(stationOf([dish('Tofu Stir Fry', 'Entrees', 20, ['Vegan'])]))]
    const alwaysLast = () => 0.99
    expect(suggestPlate(withStirFry, true, alwaysLast)[0].option.item.name).toBe('Halal Herb Grilled Chicken')
    expect(suggestPlate(withStirFry, false, alwaysLast)[0].option.item.name).toBe('Tofu Stir Fry')
  })

  it('adds a second protein when the plate is short of 30 g', () => {
    const plate = suggestPlate(options, true, alwaysFirst)
    // Chicken 23 + rice 4 + cauliflower 2 + beans 2 + pineapple 0 = 31, already enough.
    expect(plate).toHaveLength(5)

    const lighter = options.filter((option) => option.item.name !== 'Halal Herb Grilled Chicken')
    const vegetarianPlate = suggestPlate(lighter, true, alwaysFirst)
    expect(vegetarianPlate.filter((slot) => slot.group === 'protein')).toHaveLength(1)
    expect(plateTotals(vegetarianPlate).proteinGrams).toBe(12 + 4 + 2 + 2 + 0)
  })

  it('offers swaps from the same food group that are not already on the plate', () => {
    const plate = suggestPlate(options, true, alwaysFirst)
    const vegetableSlot = plate.findIndex((slot) => slot.group === 'vegetable')
    expect(swapChoices(options, plate, vegetableSlot).map((option) => option.item.name)).toEqual([
      'Steamed Broccoli Florets',
    ])
  })

  it('lists favorite dishes first among the swaps', () => {
    const plate = suggestPlate(options, true, alwaysFirst)
    const grainSlot = plate.findIndex((slot) => slot.group === 'grain')
    const vegetableSlot = plate.findIndex((slot) => slot.group === 'vegetable')
    const favorites = new Set(['Steamed Broccoli Florets'])
    expect(swapChoices(options, plate, vegetableSlot, favorites)[0].item.name).toBe('Steamed Broccoli Florets')
    expect(swapChoices(options, plate, grainSlot, favorites)).toEqual([])
  })

  it('leaves whole-tray servings off the plate', () => {
    const tray: MenuItem = {
      ...dish('Penne with Garlic and Mushrooms', 'Entrees', 284),
      nutrition: {
        servingSize: '2" Pan (9758g)',
        calories: 9930,
        proteinGrams: 284,
        carbsGrams: 1600,
        fatGrams: 300,
        fiberGrams: 90,
      },
    }
    expect(hasRealisticServing(tray)).toBe(false)
    expect(hasRealisticServing(dish('Brown Rice', 'Starches', 4))).toBe(true)
    const withTray: MealMenu = { ...dinner, stations: [{ stationName: 'Saporito Pasta', items: [tray] }] }
    expect(plateOptions(withTray)).toEqual([])
  })

  it('tops up a high target with one protein side, never a second main', () => {
    const proteinRich: MealMenu = {
      ...dinner,
      stations: [
        {
          stationName: 'Grillworks',
          items: [
            dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal']),
            dish('Toasted Chickpeas', 'Appetizers & Sides', 12, ['Vegan']),
            dish('Tofu Scramble', 'Entrees', 11, ['Vegan']),
            dish('Halal Beef Burger', 'Entrees', 30, ['Halal']),
          ],
        },
      ],
    }
    const plate = suggestPlate(plateOptions(proteinRich), true, alwaysFirst, 70)
    const proteins = plate.filter((slot) => slot.group === 'protein').map((slot) => slot.option.item.name)
    expect(proteins).toEqual(['Halal Herb Grilled Chicken', 'Toasted Chickpeas'])
  })

  it('leaves out the grain when the main already holds one, like pizza or a sandwich', () => {
    const pizza = plateOptions(stationOf([dish('Supreme Pizza', 'Entrees', 13)]))[0]
    const pizzaPlate = suggestPlate([...options, pizza], false, alwaysFirst, 30, null, pizza)
    expect(pizzaPlate.filter((slot) => slot.group === 'grain')).toEqual([])
    expect(grainIsInMain(pizzaPlate)).toBe(true)

    // A burger patty is just the meat, so it still gets a bun or another grain.
    const patty = plateOptions(stationOf([dish('Beyond Burger Patty', 'Entrees', 20)]))[0]
    const pattyPlate = suggestPlate([...options, patty], false, alwaysFirst, 30, null, patty)
    expect(pattyPlate.filter((slot) => slot.group === 'grain')).toHaveLength(1)
  })

  it('builds the plate around a main the viewer picked', () => {
    const chickpeas = options.find((option) => option.item.name === 'Toasted Chickpeas')!
    const plate = suggestPlate(options, true, alwaysFirst, 30, null, chickpeas)
    expect(plate[0].option.item.name).toBe('Toasted Chickpeas')
    expect(plate.map((slot) => slot.group)).toEqual(expect.arrayContaining(['grain', 'vegetable']))
    expect(plate.filter((slot) => slot.option.item.name === 'Toasted Chickpeas')).toHaveLength(1)
  })

  // The 2026-11-30 mock classmate run got Steamed Tofu (8 g) over Julienned Chicken (18 g), from four stations.
  describe('protein-rich mains and at most two stations', () => {
    const stationsOn = (plate: ReturnType<typeof suggestPlate>) =>
      new Set(plate.map((slot) => slot.option.stations[0]))
    const anyRandom = [0, 0.3, 0.6, 0.99].map((value) => () => value)

    it('picks a main with at least 15 g protein whenever there is one', () => {
      const menu = plateOptions(
        stationOf([
          dish('Jain Chana Masala', 'Entrees', 6, ['Vegan']),
          dish('Stuffed Portobello', 'Entrees', 9, ['Vegan']),
          dish('Grilled Salmon Filet', 'Entrees', 24, ['Fish']),
          dish('Jasmine Rice', 'Starches', 2, ['Vegan']),
        ]),
      )
      for (const random of anyRandom) {
        expect(suggestPlate(menu, true, random)[0].option.item.name).toBe('Grilled Salmon Filet')
      }
    })

    it('tops up with the most protein-rich side, not a random one', () => {
      const menu = plateOptions(
        stationOf([
          dish('Jain Chana Masala', 'Entrees', 6, ['Vegan']),
          dish('Steamed Tofu', 'Proteins', 8, ['Vegan']),
          dish('Julienned Chicken', 'Proteins', 18, ['Halal']),
          dish('Hard Boiled Egg', 'Proteins', 6),
        ]),
      )
      for (const random of anyRandom) {
        const sides = suggestPlate(menu, true, random).filter((slot) => slot.group === 'protein').slice(1)
        expect(sides.map((slot) => slot.option.item.name)).toEqual(['Julienned Chicken'])
      }
    })

    it('fills the plate from the main station and one more', () => {
      const fourStations: MealMenu = {
        ...dinner,
        stations: [
          { stationName: 'Grillworks', items: [dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal'])] },
          {
            stationName: 'Grains & Greens',
            items: [
              dish('Quinoa', 'Starches', 4, ['Vegan']),
              dish('Asparagus', 'Vegetables', 3, ['Vegan']),
              dish('Steamed Carrots', 'Vegetables', 1, ['Vegan']),
            ],
          },
          { stationName: 'Fusion 48', items: [dish('Jasmine Rice', 'Starches', 2, ['Vegan'])] },
          { stationName: 'Saporito Pasta', items: [dish('Steamed Broccoli Florets', 'Vegetables', 5, ['Vegan'])] },
          { stationName: 'Inclusive Solutions Kitchen', items: [dish('Fresh Pineapple', 'Fruits', 0, ['Vegan'])] },
        ],
      }
      for (const random of anyRandom) {
        const plate = suggestPlate(plateOptions(fourStations), true, random)
        const notFruit = plate.filter((slot) => slot.group !== 'fruit')
        expect(stationsOn(notFruit)).toEqual(new Set(['Grillworks', 'Grains & Greens']))
        expect(plate.map((slot) => slot.option.item.name)).toEqual([
          'Halal Herb Grilled Chicken',
          'Quinoa',
          expect.any(String),
          expect.any(String),
          'Fresh Pineapple',
        ])
      }
    })

    it("stays at the main's station when it has a grain and two vegetables", () => {
      const oneStationPlate: MealMenu = {
        ...dinner,
        stations: [
          {
            stationName: 'Grillworks',
            items: [
              dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal']),
              dish('Jasmine Rice', 'Starches', 2, ['Vegan']),
              dish('Asparagus', 'Vegetables', 3, ['Vegan']),
              dish('Baked Beans', 'Vegetables', 7, ['Vegan']),
            ],
          },
          {
            stationName: 'Grains & Greens',
            items: [dish('Quinoa', 'Starches', 4, ['Vegan']), dish('Steamed Carrots', 'Vegetables', 1, ['Vegan'])],
          },
          { stationName: 'Inclusive Solutions Kitchen', items: [dish('Fresh Pineapple', 'Fruits', 0, ['Vegan'])] },
        ],
      }
      for (const random of anyRandom) {
        const plate = suggestPlate(plateOptions(oneStationPlate), true, random)
        const notFruit = plate.filter((slot) => slot.group !== 'fruit')
        expect(stationsOn(notFruit)).toEqual(new Set(['Grillworks']))
        expect(notFruit).toHaveLength(4)
        // Only a few stations serve fruit, so the plate still gets the pineapple from its own line.
        expect(plate.find((slot) => slot.group === 'fruit')?.option.item.name).toBe('Fresh Pineapple')
      }
    })

    it('still finishes a plate from a third station when two have no vegetables', () => {
      const sparse: MealMenu = {
        ...dinner,
        stations: [
          { stationName: 'Grillworks', items: [dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal'])] },
          { stationName: 'Fusion 48', items: [dish('Jasmine Rice', 'Starches', 2, ['Vegan'])] },
          { stationName: 'Saporito Pasta', items: [dish('Steamed Broccoli Florets', 'Vegetables', 5, ['Vegan'])] },
          { stationName: 'Grains & Greens', items: [dish('Asparagus', 'Vegetables', 3, ['Vegan'])] },
        ],
      }
      const plate = suggestPlate(plateOptions(sparse), true, alwaysFirst)
      expect(plate.filter((slot) => slot.group === 'vegetable')).toHaveLength(2)
    })
  })

  it('offers mains, not sides: favorites, then halal meat, then the most protein', () => {
    const withStirFry = [...options, ...plateOptions(stationOf([dish('Tofu Stir Fry', 'Entrees', 30, ['Vegan'])]))]
    const names = (favorites: string[], preferHalalMeat = true) =>
      mainChoices(withStirFry, preferHalalMeat, new Set(favorites)).map((option) => option.item.name)
    // Toasted Chickpeas is a side, so it is never offered as the main.
    expect(names([])).toEqual(['Halal Herb Grilled Chicken', 'Tofu Stir Fry'])
    expect(names(['Tofu Stir Fry'])).toEqual(['Tofu Stir Fry', 'Halal Herb Grilled Chicken'])
    expect(names([], false)).toEqual(['Tofu Stir Fry', 'Halal Herb Grilled Chicken'])
  })

  // A vegan PAR dinner (2026-11-15) said "No main dishes" because its stew and portobello have under 10 g protein.
  describe('a vegan dinner with low-protein entrées', () => {
    const veganDinner = plateOptions(
      stationOf([
        dish('Three Bean Stew', 'Entrees', 8, ['Vegan']),
        dish('Stuffed Portobello', 'Entrees', 6, ['Vegan']),
        dish('Vegetarian Jambalaya', 'Entrees', 5, ['Vegan']),
        dish('Firm Tofu', 'Proteins', 6, ['Vegan']),
        dish('Jasmine Rice', 'Starches', 2, ['Vegan']),
        dish('Sesame Broccoli', 'Vegetables', 3, ['Vegan']),
      ]),
    )

    it('offers the entrées as mains, but not the tofu side', () => {
      const names = mainChoices(veganDinner, false, new Set()).map((option) => option.item.name)
      expect(names).toEqual(['Three Bean Stew', 'Stuffed Portobello', 'Vegetarian Jambalaya'])
    })

    it('puts a picked entrée in the Protein section and tops it up with the tofu side', () => {
      const stew = veganDinner.find((option) => option.item.name === 'Three Bean Stew')!
      const plate = suggestPlate(veganDinner, false, alwaysFirst, 30, null, stew)
      const proteinNames = plate.filter((slot) => slot.group === 'protein').map((slot) => slot.option.item.name)
      expect(proteinNames).toEqual(['Three Bean Stew', 'Firm Tofu'])
    })

    it('treats jambalaya as holding its own rice', () => {
      const jambalaya = veganDinner.find((option) => option.item.name === 'Vegetarian Jambalaya')!
      const plate = suggestPlate(veganDinner, false, alwaysFirst, 30, null, jambalaya)
      expect(grainIsInMain(plate)).toBe(true)
      expect(plate.some((slot) => slot.option.item.name === 'Jasmine Rice')).toBe(false)
    })

    it('still prefers a protein-rich main for Surprise me', () => {
      const withTempeh = [...veganDinner, ...plateOptions(stationOf([dish('Tempeh Stir Fry', 'Entrees', 14, ['Vegan'])]))]
      const plate = suggestPlate(withTempeh, false, alwaysFirst)
      expect(plate[0].option.item.name).toBe('Tempeh Stir Fry')
    })
  })

  it('offers grains not on the plate yet to add as an extra one, favorites first', () => {
    const withPita = [...options, ...plateOptions(stationOf([dish('Pita Bread', 'Breads', 6, ['Vegan'])]))]
    const plate = suggestPlate(withPita, true, alwaysFirst)
    const onPlate = plate.filter((slot) => slot.group === 'grain').map((slot) => slot.option.item.name)
    const names = choicesInGroup(withPita, plate, 'grain', new Set(['Pita Bread'])).map((option) => option.item.name)
    expect(names[0]).toBe('Pita Bread')
    expect(names.some((name) => onPlate.includes(name))).toBe(false)
  })

  it('lets Protein and Vegetables be added to and removed from, like Grains, but not Fruit', () => {
    expect(ADD_DISH_LABEL.protein).toBe('Add a protein')
    expect(ADD_DISH_LABEL.vegetable).toBe('Add a vegetable')
    expect(ADD_DISH_LABEL.grain).toBe('Add a grain')
    expect(ADD_DISH_LABEL.fruit).toBeUndefined()
  })

  it('offers proteins and vegetables not on the plate yet to add', () => {
    const plate = suggestPlate(options, true, alwaysFirst)
    for (const group of ['protein', 'vegetable'] as const) {
      const onPlate = plate.filter((slot) => slot.group === group).map((slot) => slot.option.item.name)
      const choices = choicesInGroup(options, plate, group)
      expect(choices.every((option) => option.group === group)).toBe(true)
      expect(choices.some((option) => onPlate.includes(option.item.name))).toBe(false)
    }
  })

  it('says a section emptied by Remove is "Not on this plate", not "None served"', () => {
    const plate = suggestPlate(options, true, alwaysFirst)
    const withoutVegetables = plate.filter((slot) => slot.group !== 'vegetable')
    expect(emptySectionText(options, withoutVegetables, 'vegetable')).toBe('Not on this plate')
    const noVegetablesServed = options.filter((option) => option.group !== 'vegetable')
    expect(emptySectionText(noVegetablesServed, withoutVegetables, 'vegetable')).toBe('None served')
  })

  it('counts each dish times its servings in the plate totals, rounded', () => {
    const plate = suggestPlate(options, true, alwaysFirst)
    const oneEach = plateTotals(plate)
    const [first, ...rest] = plate
    const firstProtein = first.option.item.nutrition?.proteinGrams ?? 0
    expect(plateTotals([{ ...first, servings: 2 }, ...rest]).proteinGrams).toBe(oneEach.proteinGrams + firstProtein)
    expect(plateTotals([{ ...first, servings: 0.5 }, ...rest]).calories).toBe(oneEach.calories - 50)
    expect(Number.isInteger(plateTotals([{ ...first, servings: 1.5 }]).proteinGrams)).toBe(true)
  })

  it('writes the portion on the plate, like "Brown Rice ×2" or "×½", and nothing for one serving', () => {
    const [rice] = options.filter((option) => option.item.name === 'Brown Rice')
    expect(dishLabel({ group: 'grain', option: rice })).toBe('Brown Rice')
    expect(dishLabel({ group: 'grain', option: rice, servings: 2 })).toBe('Brown Rice ×2')
    expect(dishLabel({ group: 'grain', option: rice, servings: 0.5 })).toBe('Brown Rice ×½')
    expect(servingsText(1.5)).toBe('1½')
  })

  it('never puts a soup on a built plate, even when it is the only grain or vegetable', () => {
    const soupMenu = stationOf([
      dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal']),
      dish('Chicken Noodle Soup', 'Soups', 8, ['Halal']),
      dish('Vegetable Soup', 'Soups', 0, ['Vegan']),
      dish('Halal Congee Rice Soup', 'Starches', 0, ['Halal']),
      dish('Beef Chili', 'Soups', 16, ['Halal']),
      dish('Fresh Pineapple', 'Fruits', 0, ['Vegan']),
    ])
    const soupOptions = plateOptions(soupMenu)
    for (let i = 0; i < 20; i++) {
      const plate = suggestPlate(soupOptions, true, () => i / 20)
      expect(plate.map((slot) => slot.option.item.name)).toEqual(['Halal Herb Grilled Chicken', 'Fresh Pineapple'])
    }
    expect(mainChoices(soupOptions, true, new Set()).map((option) => option.item.name)).toEqual([
      'Halal Herb Grilled Chicken',
    ])
  })

  it('picks full-sized vegetables over small ones, even from another station', () => {
    const serving = (item: MenuItem, servingSize: string): MenuItem => ({
      ...item,
      nutrition: { ...item.nutrition!, servingSize },
    })
    const grillworks = {
      stationName: 'Grillworks',
      items: [
        dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal']),
        serving(dish('Sautéed Mushrooms', 'Vegetables', 1), '1/4 Cup (24g)'),
        serving(dish('Sautéed Onions', 'Vegetables', 0), '1/4 Cup (27g)'),
      ],
    }
    const fusion = {
      stationName: 'Fusion 48',
      items: [
        serving(dish('Steamed Broccoli Florets', 'Vegetables', 3), '1/2 Cup (115g)'),
        serving(dish('Italian Vegetables', 'Vegetables', 1), '1/2 Cup (85g)'),
      ],
    }
    const options = plateOptions({ ...dinner, stations: [grillworks, fusion] })
    const vegetablesOn = (plate: ReturnType<typeof suggestPlate>) =>
      plate.filter((slot) => slot.group === 'vegetable').map((slot) => slot.option.item.name)
    for (let i = 0; i < 20; i++) {
      const vegetables = vegetablesOn(suggestPlate(options, true, () => i / 20))
      expect(vegetables.sort()).toEqual(['Italian Vegetables', 'Steamed Broccoli Florets'])
    }
    // Small ones still fill the plate when nothing bigger is served, and can always be added by hand.
    const smallOnly = plateOptions({ ...dinner, stations: [grillworks] })
    expect(vegetablesOn(suggestPlate(smallOnly, true, alwaysFirst))).toHaveLength(2)
    const addable = choicesInGroup(options, suggestPlate(options, true, alwaysFirst), 'vegetable')
    expect(addable.map((option) => option.item.name)).toEqual(['Sautéed Mushrooms', 'Sautéed Onions'])
  })

  it('gives a curry rice from its own line, and no grain at all rather than one that clashes', () => {
    const curryLine = {
      stationName: 'Fusion 48',
      items: [dish('Thai Panang Curry w/ Chicken', 'Entrees', 22), dish('Jasmine Rice', 'Starches', 3)],
    }
    const breadLine = {
      stationName: 'Grillworks',
      items: [dish('Cornbread', 'Breads', 3), dish('Garlic Bread Sticks', 'Breads', 4)],
    }
    const grainOn = (plate: ReturnType<typeof suggestPlate>) =>
      plate.filter((slot) => slot.group === 'grain').map((slot) => slot.option.item.name)
    const withRice = plateOptions({ ...dinner, stations: [curryLine, breadLine] })
    for (let i = 0; i < 20; i++) {
      expect(grainOn(suggestPlate(withRice, false, () => i / 20))).toEqual(['Jasmine Rice'])
    }
    const noRice = plateOptions({ ...dinner, stations: [{ ...curryLine, items: [curryLine.items[0]] }, breadLine] })
    const plate = suggestPlate(noRice, false, alwaysFirst)
    expect(grainOn(plate)).toEqual([])
    // Any grain can still be added by hand.
    expect(choicesInGroup(noRice, plate, 'grain').map((option) => option.item.name)).toEqual([
      'Cornbread',
      'Garlic Bread Sticks',
    ])
  })

  it('counts chow mein, udon, and soba mains as holding their grain', () => {
    const mainSlot = (name: string) => ({
      group: 'protein' as const,
      option: plateOptions(stationOf([dish(name, 'Entrees', 10)]))[0],
    })
    expect(grainIsInMain([mainSlot('Vegetable Chow Mein')])).toBe(true)
    expect(grainIsInMain([mainSlot('Vegetable Yaki Udon')])).toBe(true)
    expect(grainIsInMain([mainSlot('Vegetable & Soba Noodle Stir Fry')])).toBe(true)
  })

  it('puts at most one bean dish among the vegetables when another vegetable is served', () => {
    // Real dishes from ISR's Dec 4 dinner, where plates got Northern Beans and Pinto Beans.
    const menu = stationOf([
      dish('Halal Herb Grilled Chicken', 'Entrees', 23, ['Halal']),
      dish('Northern Beans', 'Vegetables', 8),
      dish('Pinto Beans', 'Starches', 7),
      dish('Smoked Red Beans', 'Starches', 11),
      dish('Steamed Broccoli Florets', 'Vegetables', 3),
    ])
    const options = plateOptions(menu)
    for (let i = 0; i < 20; i++) {
      const vegetables = suggestPlate(options, true, () => i / 20).filter((slot) => slot.group === 'vegetable')
      expect(vegetables.map((slot) => slot.option.item.name)).toContain('Steamed Broccoli Florets')
    }
  })

  it('returns an empty plate when nothing is OK', () => {
    expect(suggestPlate([], true, alwaysFirst)).toEqual([])
  })
})

describe('sameDishes', () => {
  const option = (name: string) => ({ item: { name } as MenuItem, group: 'grain' as const, stations: [] })
  it('ignores the order of the dishes', () => {
    const rice = { group: 'grain' as const, option: option('Rice') }
    const beans = { group: 'vegetable' as const, option: option('Green Beans') }
    expect(sameDishes([rice, beans], [beans, rice])).toBe(true)
    expect(sameDishes([rice, beans], [rice])).toBe(false)
  })
})
