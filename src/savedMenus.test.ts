import { describe, expect, it } from 'vitest'
import type { Dish, HallMeal } from '../shared/menuTypes.ts'
import { addDays } from './dateLabels.ts'
import { menuChangeNote, menuChanges, parseSavedMenus, withMenu } from './savedMenus.ts'

function dish(name: string, calories = 100): Dish {
  return {
    name,
    category: 'Entrees',
    traits: [],
    ingredients: null,
    nutrition: {
      servingSize: '1 serving',
      calories,
      proteinGrams: 10,
      carbsGrams: 10,
      fatGrams: 1,
      fiberGrams: 1,
    },
  }
}

function lunch(date: string, names: string[], hall: HallMeal['hall'] = 'isr'): HallMeal {
  return { hall, date, meal: 'Lunch', stations: [{ stationName: 'Grillworks', dishes: names.map((name) => dish(name)) }] }
}

describe('saved menus', () => {
  it('reads back what was saved and drops damaged entries', () => {
    const saved = withMenu({}, lunch('2026-12-02', ['Beef Chili']), '2026-12-01')
    const text = JSON.stringify({ ...saved, broken: { hall: 'isr' }, other: 42 })
    expect(parseSavedMenus(text)).toEqual(saved)
    expect(parseSavedMenus('not json')).toEqual({})
    expect(parseSavedMenus(null)).toEqual({})
  })

  it('forgets days before today', () => {
    const yesterday = withMenu({}, lunch('2026-11-30', ['Beef Chili']), '2026-11-30')
    const saved = withMenu(yesterday, lunch('2026-12-02', ['Quinoa']), '2026-12-01')
    expect(Object.values(saved).map((menu) => menu.date)).toEqual(['2026-12-02'])
  })

  it('keeps at most 36 menus, dropping the earliest days first', () => {
    let saved = {}
    for (let day = 0; day < 40; day++) saved = withMenu(saved, lunch(addDays('2026-12-01', day), ['Quinoa']), '2026-12-01')
    const dates = Object.values(saved as Record<string, HallMeal>).map((menu) => menu.date)
    expect(dates).toHaveLength(36)
    expect(dates).not.toContain('2026-12-04')
    expect(dates).toContain('2026-12-05')
    expect(dates).toContain('2027-01-09')
  })
})

describe('menu changes', () => {
  const saved = lunch('2026-12-02', ['Beef Chili', 'Quinoa', 'Asparagus'])

  it('finds nothing when the fresh menu is the same', () => {
    expect(menuChanges(saved, structuredClone(saved))).toBeNull()
  })

  it('lists dishes added and removed', () => {
    const fresh = lunch('2026-12-02', ['Quinoa', 'Asparagus', 'Fresh Pineapple'])
    const changes = menuChanges(saved, fresh)!
    expect(changes).toEqual({ added: ['Fresh Pineapple'], removed: ['Beef Chili'] })
    expect(menuChangeNote(changes)).toBe('Added Fresh Pineapple. Removed Beef Chili.')
  })

  it('still notes a change when only a dish’s details changed', () => {
    const fresh = structuredClone(saved)
    fresh.stations[0].dishes[0] = dish('Beef Chili', 250)
    const changes = menuChanges(saved, fresh)!
    expect(changes).toEqual({ added: [], removed: [] })
    expect(menuChangeNote(changes)).toBe('Some dishes moved stations or had their details changed.')
  })

  it('shortens a long list', () => {
    const fresh = lunch('2026-12-02', ['Beef Chili', 'Quinoa', 'Asparagus', 'A', 'B', 'C', 'D', 'E'])
    expect(menuChangeNote(menuChanges(saved, fresh)!)).toBe('Added A, B, C, and 2 more.')
  })
})
