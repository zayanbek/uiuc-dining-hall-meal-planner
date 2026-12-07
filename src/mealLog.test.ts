import { describe, expect, it } from 'vitest'
import type { MenuItem } from '../shared/menuTypes.ts'
import {
  chartsButtonStandsOut,
  dailyTotals,
  entriesByDay,
  hasEnoughDaysForCharts,
  makeLogEntry,
  changeServings,
  makeLogEntryFromDishes,
  makeOutsideFoodEntry,
  parseMealLog,
  placeName,
} from './mealLog.ts'
import type { PlateSlot } from './plate/suggestPlate.ts'

function slot(name: string, calories: number, protein: number, group: PlateSlot['group']): PlateSlot {
  const item: MenuItem = {
    name,
    category: '',
    traits: [],
    verdict: 'ok',
    reasons: [],
    ingredients: null,
    nutrition: { servingSize: '', calories, proteinGrams: protein, carbsGrams: 10, fatGrams: 1, fiberGrams: 2 },
  }
  return { group, option: { item, group, stations: ['Grillworks'] } }
}

describe('meal log', () => {
  const plate = [slot('Halal Beef Burger', 310, 30, 'protein'), slot('Brown Rice', 90, 4, 'grain')]
  const burgerServing = { calories: 310, proteinGrams: 30, carbsGrams: 10, fiberGrams: 2 }
  const riceServing = { calories: 90, proteinGrams: 4, carbsGrams: 10, fiberGrams: 2 }

  it('changes a logged dish to two servings and updates calories, protein, carbs, and fiber', () => {
    const entry = makeLogEntry('2026-12-02', 'Dinner', 'isr', plate, 'e')
    const changed = changeServings(entry, 0, 2)
    expect(changed.dishes[0]).toMatchObject({ name: 'Halal Beef Burger', calories: 620, proteinGrams: 60, servings: 2 })
    expect(changed.totals).toEqual({ calories: 710, proteinGrams: 64, carbsGrams: 30, fiberGrams: 6 })
    expect(changed.dishes[1]).toEqual(entry.dishes[1])
  })

  it('goes back to the same numbers after ½ and then 1 serving, with no rounding drift', () => {
    const entry = makeLogEntry('2026-12-02', 'Dinner', 'isr', [slot('Sausage Patties', 70, 9, 'protein')], 'e')
    const half = changeServings(entry, 0, 0.5)
    expect(half.totals.proteinGrams).toBe(5)
    const back = changeServings(half, 0, 1)
    expect(back.dishes[0]).toEqual(entry.dishes[0])
    expect(back.totals).toEqual(entry.totals)
  })

  it('changes only calories and protein for a dish logged before per-serving nutrition was saved', () => {
    const old = {
      ...makeLogEntry('2026-11-20', 'Lunch', 'isr', plate, 'old'),
      dishes: [
        { name: 'Halal Beef Burger', calories: 310, proteinGrams: 30 },
        { name: 'Brown Rice', calories: 90, proteinGrams: 4 },
      ],
    }
    const changed = changeServings(old, 1, 2)
    expect(changed.dishes[1]).toEqual({ name: 'Brown Rice', calories: 180, proteinGrams: 8, servings: 2 })
    expect(changed.totals).toEqual({ calories: 490, proteinGrams: 38, carbsGrams: 20, fiberGrams: 4 })
  })

  it('saves each dish and the plate totals under the meal date', () => {
    const entry = makeLogEntry('2026-10-15', 'Lunch', 'isr', plate, 'entry-1')
    expect(entry).toEqual({
      id: 'entry-1',
      date: '2026-10-15',
      meal: 'Lunch',
      hall: 'isr',
      dishes: [
        { name: 'Halal Beef Burger', calories: 310, proteinGrams: 30, perServing: burgerServing },
        { name: 'Brown Rice', calories: 90, proteinGrams: 4, perServing: riceServing },
      ],
      totals: { calories: 400, proteinGrams: 34, carbsGrams: 20, fiberGrams: 4 },
    })
  })

  it('logs two servings and half a serving as that much, so Log and Goals get the right totals', () => {
    const [burger, rice] = plate
    const entry = makeLogEntry('2026-12-02', 'Dinner', 'isr', [{ ...burger, servings: 2 }, { ...rice, servings: 0.5 }], 'x')
    expect(entry.dishes).toEqual([
      { name: 'Halal Beef Burger', calories: 620, proteinGrams: 60, servings: 2, perServing: burgerServing },
      { name: 'Brown Rice', calories: 45, proteinGrams: 2, servings: 0.5, perServing: riceServing },
    ])
    expect(entry.totals).toEqual({ calories: 665, proteinGrams: 62, carbsGrams: 25, fiberGrams: 5 })
    expect(parseMealLog(JSON.stringify([entry]))).toEqual([entry])
  })

  it('logs a meal built dish by dish with the same totals, so it counts in the charts', () => {
    const dishes = plate.map((plateSlot) => plateSlot.option.item)
    const entry = makeLogEntryFromDishes('2026-10-26', 'Dinner', 'ike', dishes, 'mine')
    expect(entry.dishes.map((dish) => dish.name)).toEqual(['Halal Beef Burger', 'Brown Rice'])
    expect(entry.totals).toEqual({ calories: 400, proteinGrams: 34, carbsGrams: 20, fiberGrams: 4 })
    expect(parseMealLog(JSON.stringify([entry]))).toEqual([entry])
    expect(dailyTotals([entry], '2026-10-26', 1)[0].proteinGrams).toBe(34)
  })

  it('reads back a saved log and drops broken entries', () => {
    const good = makeLogEntry('2026-10-15', 'Dinner', 'par', plate, 'good')
    const saved = JSON.stringify([good, { id: 'bad', date: 'yesterday' }, 42])
    expect(parseMealLog(saved)).toEqual([good])
    expect(parseMealLog('not json')).toEqual([])
    expect(parseMealLog(null)).toEqual([])
  })
})

describe('daily totals', () => {
  const burger = [slot('Halal Beef Burger', 310, 30, 'protein')]
  const entries = [
    makeLogEntry('2026-10-14', 'Lunch', 'isr', burger, 'a'),
    makeLogEntry('2026-10-14', 'Dinner', 'par', burger, 'b'),
    makeLogEntry('2026-10-12', 'Breakfast', 'ike', burger, 'c'),
    makeLogEntry('2026-09-01', 'Lunch', 'isr', burger, 'too-old'),
  ]

  it('adds up each day and leaves days with nothing logged empty', () => {
    const week = dailyTotals(entries, '2026-10-14', 7)
    expect(week.map((day) => day.date)).toEqual([
      '2026-10-08', '2026-10-09', '2026-10-10', '2026-10-11', '2026-10-12', '2026-10-13', '2026-10-14',
    ])
    expect(week[6]).toEqual({
      date: '2026-10-14', mealsLogged: 2, calories: 620, proteinGrams: 60, carbsGrams: 20, fiberGrams: 4,
    })
    expect(week[4].calories).toBe(310)
    expect(week[5]).toEqual({
      date: '2026-10-13', mealsLogged: 0, calories: null, proteinGrams: null, carbsGrams: null, fiberGrams: null,
    })
  })

  it('crosses month boundaries', () => {
    expect(dailyTotals([], '2026-11-02', 3).map((day) => day.date)).toEqual(['2026-10-31', '2026-11-01', '2026-11-02'])
  })

  // Zayan found Lunch listed above Dinner on the same day, which put the latest plate second.
  it('groups logged plates by day, newest first, with the latest meal of each day on top', () => {
    const grouped = entriesByDay(entries)
    expect(grouped.map((day) => day.date)).toEqual(['2026-10-14', '2026-10-12', '2026-09-01'])
    expect(grouped[0].entries.map((entry) => entry.meal)).toEqual(['Dinner', 'Lunch'])
  })

  it('waits for meals on two different days before showing charts', () => {
    expect(hasEnoughDaysForCharts([])).toBe(false)
    // Two meals on one day are still one dot per chart.
    expect(hasEnoughDaysForCharts(entries.slice(0, 2))).toBe(false)
    expect(hasEnoughDaysForCharts(entries.slice(0, 3))).toBe(true)
  })

  it('makes the Show charts button stand out until the charts were seen in the last week', () => {
    expect(chartsButtonStandsOut(null, '2026-11-07')).toBe(true)
    expect(chartsButtonStandsOut('2026-11-07', '2026-11-07')).toBe(false)
    expect(chartsButtonStandsOut('2026-11-01', '2026-11-07')).toBe(false)
    expect(chartsButtonStandsOut('2026-10-31', '2026-11-07')).toBe(true)
  })
})

describe('food from outside the dining halls', () => {
  const proteinBar = { name: 'Protein bar', calories: 200, proteinGrams: 20, carbsGrams: null, fiberGrams: null }

  it('logs one serving that counts in the day totals, with blank carbs and fiber as 0', () => {
    const entry = makeOutsideFoodEntry('2026-12-04', 'Snack', proteinBar, 'bar')
    expect(entry).toMatchObject({ hall: 'outside', meal: 'Snack', dishes: [{ name: 'Protein bar', calories: 200 }] })
    expect(dailyTotals([entry], '2026-12-04', 1)[0]).toMatchObject({ calories: 200, proteinGrams: 20, carbsGrams: 0 })
    expect(placeName(entry.hall)).toBe('Outside')
  })

  it('can be changed to two servings on Log', () => {
    const entry = makeOutsideFoodEntry('2026-12-04', 'Snack', proteinBar, 'bar')
    expect(changeServings(entry, 0, 2).totals).toEqual({
      calories: 400,
      proteinGrams: 40,
      carbsGrams: 0,
      fiberGrams: 0,
    })
  })

  it('survives being saved and read back, and a snack sorts after dinner', () => {
    const snack = makeOutsideFoodEntry('2026-12-04', 'Snack', proteinBar, 'bar')
    const dinner = makeLogEntry('2026-12-04', 'Dinner', 'isr', [slot('Brown Rice', 90, 4, 'grain')], 'rice')
    const saved = parseMealLog(JSON.stringify([snack, dinner]))
    expect(saved).toHaveLength(2)
    expect(entriesByDay(saved)[0].entries.map((entry) => entry.meal)).toEqual(['Snack', 'Dinner'])
  })
})
