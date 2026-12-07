import { describe, expect, it } from 'vitest'
import { backLabel, backPlaceFor, jumpFor, type PlanPlace } from './favoriteJump.ts'

const parDinner: PlanPlace = { hall: 'par', choice: { date: '2026-11-14', meal: 'Dinner' } }
const isrDinner: PlanPlace = { hall: 'isr', choice: { date: '2026-11-14', meal: 'Dinner' } }
const isrLunch: PlanPlace = { hall: 'isr', choice: { date: '2026-11-14', meal: 'Lunch' } }

describe('favorite jump', () => {
  it('offers a way back to PAR Dinner after a favorite opened ISR Dinner', () => {
    const jump = jumpFor(parDinner, isrDinner)
    expect(backPlaceFor(jump, isrDinner)).toEqual(parDinner)
    expect(backLabel(parDinner, isrDinner)).toBe('PAR Dinner')
  })

  it('stops offering it once another hall or meal is on screen', () => {
    expect(backPlaceFor(jumpFor(parDinner, isrDinner), isrLunch)).toBeNull()
    expect(backPlaceFor(jumpFor(parDinner, isrDinner), parDinner)).toBeNull()
  })

  it('offers nothing when the tap opened the menu already on screen', () => {
    expect(jumpFor(isrDinner, isrDinner)).toBeNull()
  })

  it('names the day when the way back is to another day', () => {
    const tomorrowPar: PlanPlace = { hall: 'par', choice: { date: '2026-11-15', meal: 'Dinner' } }
    expect(backLabel(tomorrowPar, isrDinner)).toMatch(/^PAR Dinner, \S+ 15$/)
  })
})
