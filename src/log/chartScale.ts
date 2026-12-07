// Clean axis numbers for the meal log charts.

/** The smallest "round" number (1, 1.5, 2, 2.5, 3, 4, 5, 6, or 8 times a power of ten) that is at least `value`. */
export function niceCeiling(value: number): number {
  if (value <= 0) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((multiple) => multiple * power >= value) ?? 10
  return step * power
}

/** Three evenly spaced ticks from 0 to a round top that fits every value (and the target, if any). */
export function yTicks(values: (number | null)[], target?: number): number[] {
  const largest = Math.max(0, target ?? 0, ...values.filter((value): value is number => value !== null))
  // Two equal steps up to a round number, so the middle tick is round too.
  const top = niceCeiling(largest / 2) * 2
  return [0, top / 2, top]
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString()
}
