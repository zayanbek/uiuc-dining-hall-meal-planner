import { describe, expect, it } from 'vitest'
import { clockAt, clockOnReturn, mealsLeftToday, nextMeal } from './mealSchedule.ts'

// new Date(year, monthIndex, day, hour, minute) uses the computer's own time zone, like the phone does.
const at = (hour: number, minute = 0) => new Date(2026, 9, 13, hour, minute)

describe('nextMeal', () => {
  it('shows breakfast early in the morning', () => {
    expect(nextMeal(at(7, 30))).toEqual({ date: '2026-10-13', meal: 'Breakfast' })
  })

  it('shows lunch from 9 until noon, an hour after the 11:00 lunch', () => {
    expect(nextMeal(at(9))).toEqual({ date: '2026-10-13', meal: 'Lunch' })
    expect(nextMeal(at(11, 59))).toEqual({ date: '2026-10-13', meal: 'Lunch' })
  })

  it('shows dinner from noon until 7, an hour after the 6:00 dinner', () => {
    expect(nextMeal(at(12))).toEqual({ date: '2026-10-13', meal: 'Dinner' })
    expect(nextMeal(at(18, 45))).toEqual({ date: '2026-10-13', meal: 'Dinner' })
  })

  it("shows tomorrow's breakfast in the evening, even at the end of a month", () => {
    expect(nextMeal(at(20))).toEqual({ date: '2026-10-14', meal: 'Breakfast' })
    expect(nextMeal(new Date(2026, 9, 31, 22))).toEqual({ date: '2026-11-01', meal: 'Breakfast' })
  })
})

describe('mealsLeftToday', () => {
  it("keeps only today's meals that haven't ended", () => {
    expect(mealsLeftToday(at(7))).toEqual(['Breakfast', 'Lunch', 'Dinner'])
    expect(mealsLeftToday(at(14))).toEqual(['Dinner'])
    expect(mealsLeftToday(at(19))).toEqual([])
  })
})

describe('clockOnReturn', () => {
  const eveningClock = clockAt(new Date(2026, 10, 14, 20, 0))

  it('moves to the new day when a home-screen app left open overnight comes back', () => {
    const { clock, newDay } = clockOnReturn(eveningClock, new Date(2026, 10, 15, 7, 30))
    expect(clock).toEqual({ today: '2026-11-15', mealsLeft: ['Breakfast', 'Lunch', 'Dinner'] })
    expect(newDay).toBe(true)
  })

  it('drops meals that ended without starting a new day', () => {
    const morning = clockAt(new Date(2026, 10, 15, 7, 30))
    const { clock, newDay } = clockOnReturn(morning, new Date(2026, 10, 15, 14, 0))
    expect(clock.mealsLeft).toEqual(['Dinner'])
    expect(newDay).toBe(false)
  })

  it('keeps the same clock when nothing changed', () => {
    expect(clockOnReturn(eveningClock, new Date(2026, 10, 14, 22, 0)).clock).toBe(eveningClock)
  })
})
