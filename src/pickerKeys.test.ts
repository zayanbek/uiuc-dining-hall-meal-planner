import { describe, expect, it } from 'vitest'
import { nextOptionIndex } from './pickerKeys.ts'

describe('nextOptionIndex', () => {
  it('moves down and up through the options, wrapping at the ends', () => {
    expect(nextOptionIndex(0, 'ArrowDown', 4)).toBe(1)
    expect(nextOptionIndex(3, 'ArrowDown', 4)).toBe(0)
    expect(nextOptionIndex(0, 'ArrowUp', 4)).toBe(3)
  })

  it('jumps to the first and last option with Home and End', () => {
    expect(nextOptionIndex(2, 'Home', 7)).toBe(0)
    expect(nextOptionIndex(2, 'End', 7)).toBe(6)
  })

  it('ignores other keys and empty lists', () => {
    expect(nextOptionIndex(1, 'a', 4)).toBeNull()
    expect(nextOptionIndex(0, 'ArrowDown', 0)).toBeNull()
  })
})
