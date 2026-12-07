// Which option a key moves to in an open top bar picker.

/**
 * The index to focus after a key press, or null when the key doesn't move between options.
 * Up and Down wrap around the ends; Home and End jump to the first and last option.
 */
export function nextOptionIndex(current: number, key: string, count: number): number | null {
  if (count === 0) return null
  switch (key) {
    case 'ArrowDown':
      return current < 0 ? 0 : (current + 1) % count
    case 'ArrowUp':
      return current < 0 ? count - 1 : (current - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}
