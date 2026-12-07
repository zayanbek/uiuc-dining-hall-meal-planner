import { describe, expect, it } from 'vitest'
import { addDays, daySegments } from './dateLabels.ts'

describe('date labels', () => {
  it('adds days across the end of a month', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDays('2026-10-25', 2)).toBe('2026-10-27')
  })

  it('offers today, tomorrow, and the day after by name', () => {
    const segments = daySegments('2026-10-25')
    expect(segments.map((segment) => segment.value)).toEqual(['2026-10-25', '2026-10-26', '2026-10-27'])
    expect(segments.slice(0, 2).map((segment) => segment.label)).toEqual(['Today', 'Tomorrow'])
    expect(segments[2].label).not.toBe('Tomorrow')
  })
})
