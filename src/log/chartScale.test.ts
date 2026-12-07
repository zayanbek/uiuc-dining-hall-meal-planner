import { describe, expect, it } from 'vitest'
import { niceCeiling, yTicks } from './chartScale.ts'

describe('chart scale', () => {
  it('rounds up to a round number such as 1, 1.5, 2, 2.5, 3, 4, 5, 6, or 8 times a power of ten', () => {
    expect(niceCeiling(7)).toBe(8)
    expect(niceCeiling(180)).toBe(200)
    expect(niceCeiling(230)).toBe(250)
    expect(niceCeiling(420)).toBe(500)
    expect(niceCeiling(0)).toBe(1)
  })

  it('makes three round ticks that fit the largest value', () => {
    expect(yTicks([1240, null, 860])).toEqual([0, 800, 1600])
    expect(yTicks([45, 60])).toEqual([0, 30, 60])
  })

  it('leaves room for the target line even when every day is below it', () => {
    expect(yTicks([34, null], 90)).toEqual([0, 50, 100])
  })

  it('still draws an axis when nothing is logged', () => {
    expect(yTicks([null, null])).toEqual([0, 1, 2])
  })
})
