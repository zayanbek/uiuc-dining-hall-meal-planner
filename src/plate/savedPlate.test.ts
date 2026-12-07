import { describe, expect, it } from 'vitest'
import type { MenuItem } from '../../shared/menuTypes.ts'
import { makeLogEntry } from '../mealLog.ts'
import { plateFor, type SavedPlate } from './savedPlate.ts'

const chicken: MenuItem = {
  name: 'Halal Chicken',
  category: '',
  traits: [],
  nutrition: null,
  ingredients: null,
  verdict: 'ok',
  reasons: [],
}
const slots = [{ group: 'protein' as const, option: { item: chicken, group: 'protein' as const, stations: ['Grill'] } }]
const isrDinner = 'isr 2026-11-13 Dinner {"diet":"halal"}'
const loggedEntry = makeLogEntry('2026-11-13', 'Dinner', 'isr', slots, 'entry-1')
const loggedPlate: SavedPlate = {
  key: isrDinner,
  plate: { slots, main: { kind: 'surprise' }, isRepeat: false, loggedEntryId: 'entry-1' },
}

describe('plateFor', () => {
  it('brings back the plate, still marked logged, after a visit to another tab', () => {
    expect(plateFor(loggedPlate, isrDinner, [loggedEntry])).toEqual(loggedPlate.plate)
  })

  it('starts fresh for another hall, day, meal, or diet', () => {
    expect(plateFor(loggedPlate, 'par 2026-11-13 Dinner {"diet":"halal"}', [loggedEntry])).toBeNull()
    expect(plateFor(loggedPlate, 'isr 2026-11-13 Dinner {"diet":"vegan"}', [loggedEntry])).toBeNull()
    expect(plateFor(null, isrDinner, [loggedEntry])).toBeNull()
  })

  it('can be logged again once its entry was deleted from the log', () => {
    expect(plateFor(loggedPlate, isrDinner, [])?.loggedEntryId).toBeNull()
  })
})
