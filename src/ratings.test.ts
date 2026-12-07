import { describe, expect, it } from 'vitest'
import { parseMyRatings, ratedDishes, ratingLabel, searchRatedDishes } from './ratings.ts'

describe('the list of dishes you rated', () => {
  it('lists every rated dish, whatever its stars, highest first', () => {
    const list = ratedDishes({ Rice: 2, Naan: 5, Dal: 1, Tofu: 4 })
    expect(list.map((dish) => dish.name)).toEqual(['Naan', 'Tofu', 'Rice', 'Dal'])
  })

  it('puts dishes with the same stars in A to Z order', () => {
    const list = ratedDishes({ Rice: 4, Naan: 4, Dal: 4 })
    expect(list.map((dish) => dish.name)).toEqual(['Dal', 'Naan', 'Rice'])
  })

  it('is empty when nothing has been rated', () => {
    expect(ratedDishes({})).toEqual([])
  })
})

describe('searching the dishes you rated', () => {
  const dishes = ratedDishes({ 'Julienned Chicken': 2, 'Chicken Tikka': 5, 'Yellow Rice': 4 })

  it('finds part of a name, ignoring capitals, and keeps the highest first', () => {
    expect(searchRatedDishes(dishes, 'CHICK').map((dish) => dish.name)).toEqual(['Chicken Tikka', 'Julienned Chicken'])
  })

  it('shows everything for an empty or blank search', () => {
    expect(searchRatedDishes(dishes, '')).toHaveLength(3)
    expect(searchRatedDishes(dishes, '   ')).toHaveLength(3)
  })

  it('ignores spaces typed around the search, and finds nothing for a name that is not there', () => {
    expect(searchRatedDishes(dishes, ' rice ').map((dish) => dish.name)).toEqual(['Yellow Rice'])
    expect(searchRatedDishes(dishes, 'pizza')).toEqual([])
  })
})

describe('ratingLabel', () => {
  it("shows the viewer's rating and everyone's average together", () => {
    expect(ratingLabel(4, { average: 3.8, count: 5 })).toBe('4★ you · 3.8★ from 5 people')
  })

  it('rounds the average to one decimal and drops ".0"', () => {
    expect(ratingLabel(undefined, { average: 11 / 3, count: 3 })).toBe('3.7★ from 3 people')
    expect(ratingLabel(undefined, { average: 4, count: 1 })).toBe('4★ from 1 person')
  })

  it('shows only what is known, and nothing for an unrated dish', () => {
    expect(ratingLabel(5, undefined)).toBe('5★ you')
    expect(ratingLabel(undefined, undefined)).toBeNull()
  })
})

describe('parseMyRatings', () => {
  it('keeps only whole ratings from 1 to 5', () => {
    expect(parseMyRatings('{"Rice": 3, "Naan": 9, "Dal": 2.5, "Tofu": "4"}')).toEqual({ Rice: 3 })
    expect(parseMyRatings('[1, 2]')).toEqual({})
    expect(parseMyRatings('not json')).toEqual({})
    expect(parseMyRatings(null)).toEqual({})
  })
})
