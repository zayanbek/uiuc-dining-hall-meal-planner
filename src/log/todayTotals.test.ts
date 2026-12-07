import { describe, expect, it } from 'vitest'
import type { LogEntry } from '../mealLog.ts'
import { todayTotalsLine } from './todayTotals.ts'

function entry(id: string, date: string, calories: number, proteinGrams: number): LogEntry {
  return {
    id,
    date,
    meal: 'Lunch',
    hall: 'isr',
    dishes: [],
    totals: { calories, proteinGrams, carbsGrams: 0, fiberGrams: 0 },
  }
}

describe("today's totals on Log", () => {
  const log = [
    entry('breakfast', '2026-12-01', 430, 12.4),
    entry('lunch', '2026-12-01', 750, 24.8),
    entry('yesterday', '2026-11-30', 900, 50),
  ]

  it('adds up only today against both targets', () => {
    expect(todayTotalsLine(log, '2026-12-01', 140, 2700)).toEqual({
      calories: '1,180 / 2,700 cal',
      protein: '37 / 140 g protein',
    })
  })

  it('still shows calories, without a target, when only protein was set', () => {
    expect(todayTotalsLine(log, '2026-12-01', 140, null).calories).toBe('1,180 cal')
  })

  it('reads 0 on a day with nothing logged yet', () => {
    expect(todayTotalsLine(log, '2026-12-02', 140, 2700)).toEqual({
      calories: '0 / 2,700 cal',
      protein: '0 / 140 g protein',
    })
  })
})
