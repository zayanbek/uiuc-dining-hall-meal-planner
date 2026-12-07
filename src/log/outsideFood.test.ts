import { describe, expect, it } from 'vitest'
import type { OutsideFood } from '../mealLog.ts'
import {
  EMPTY_OUTSIDE_FOOD_FORM,
  forgetFood,
  MAX_SAVED_FOODS,
  mealForOutsideFood,
  outsideFoodDetail,
  outsideFoodFromForm,
  parseSavedFoods,
  rememberFood,
} from './outsideFood.ts'

const proteinBar: OutsideFood = {
  name: 'Protein bar',
  calories: 200,
  proteinGrams: 20,
  carbsGrams: null,
  fiberGrams: null,
}

describe('the outside food form', () => {
  it('needs only a name, calories, and protein', () => {
    const form = {
      ...EMPTY_OUTSIDE_FOOD_FORM,
      name: ' Protein bar ',
      calories: '200',
      protein: '20',
    }
    expect(outsideFoodFromForm(form)).toEqual({ food: proteinBar, errors: {} })
  })

  it('keeps carbs and fiber when typed, rounding decimals', () => {
    const form = {
      name: 'Chipotle bowl',
      calories: '815.4',
      protein: '42',
      carbs: '90.6',
      fiber: '0',
    }
    expect(outsideFoodFromForm(form).food).toEqual({
      name: 'Chipotle bowl',
      calories: 815,
      proteinGrams: 42,
      carbsGrams: 91,
      fiberGrams: 0,
    })
  })

  it('says what is missing or wrong under each field', () => {
    const { food, errors } = outsideFoodFromForm({
      name: '  ',
      calories: '',
      protein: 'lots',
      carbs: '-5',
      fiber: '900',
    })
    expect(food).toBeNull()
    expect(Object.keys(errors).sort()).toEqual(['calories', 'carbs', 'fiber', 'name', 'protein'])
    expect(errors.calories).toMatch(/Type the calories/)
    expect(errors.fiber).toMatch(/more than 100/)
  })
})

describe('saved foods', () => {
  it('puts the newest food first and replaces one with the same name', () => {
    const chips = {
      ...proteinBar,
      name: 'Chips',
      calories: 150,
      proteinGrams: 2,
    }
    const updatedBar = { ...proteinBar, name: 'protein bar', calories: 210 }
    expect(rememberFood(rememberFood([], proteinBar), chips)).toEqual([chips, proteinBar])
    expect(rememberFood([chips, proteinBar], updatedBar)).toEqual([updatedBar, chips])
  })

  it('keeps at most the newest few', () => {
    let foods: OutsideFood[] = []
    for (let index = 0; index < MAX_SAVED_FOODS + 5; index++)
      foods = rememberFood(foods, { ...proteinBar, name: `Food ${index}` })
    expect(foods).toHaveLength(MAX_SAVED_FOODS)
    expect(foods[0].name).toBe(`Food ${MAX_SAVED_FOODS + 4}`)
  })

  it('forgets a food by name', () => {
    expect(forgetFood([proteinBar], 'PROTEIN BAR')).toEqual([])
  })

  it('reads back saved foods and drops broken ones', () => {
    const saved = JSON.stringify([proteinBar, { name: '', calories: 1, proteinGrams: 1 }, { name: 'No numbers' }])
    expect(parseSavedFoods(saved)).toEqual([proteinBar])
    expect(parseSavedFoods('not json')).toEqual([])
  })

  it('describes a food with carbs and fiber only when typed', () => {
    expect(outsideFoodDetail(proteinBar)).toBe('200 cal · 20 g protein')
    expect(outsideFoodDetail({ ...proteinBar, carbsGrams: 25, fiberGrams: 3 })).toBe(
      '200 cal · 20 g protein · 25 g carbs · 3 g fiber',
    )
  })
})

describe('which meal outside food goes to', () => {
  it('is the next meal still on today, or a snack after dinner', () => {
    expect(mealForOutsideFood(['Lunch', 'Dinner'])).toBe('Lunch')
    expect(mealForOutsideFood([])).toBe('Snack')
  })
})
