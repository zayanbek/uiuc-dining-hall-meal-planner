// Where each food group sits on the drawn plate, sized like USDA MyPlate:
// grains and vegetables take a bit more room than protein and fruit.

import type { FoodGroup } from './foodGroups.ts'

export interface PlateSection {
  group: Exclude<FoodGroup, 'extra'>
  startDegrees: number
  endDegrees: number
  /** Where the section's label goes, as percentages of the plate's width and height. */
  labelLeftPercent: number
  labelTopPercent: number
  /** How wide the label can be, as a percentage of the plate, without crossing the section's edges. */
  labelWidthPercent: number
}

// Clockwise from 12 o'clock, matching MyPlate's layout (grains top right, fruit top left).
const SHARES: { group: PlateSection['group']; share: number }[] = [
  { group: 'grain', share: 0.3 },
  { group: 'protein', share: 0.2 },
  { group: 'vegetable', share: 0.3 },
  { group: 'fruit', share: 0.2 },
]

// Labels sit a little more than halfway out, where each section is widest.
const LABEL_DISTANCE = 0.6
// Space kept between a label and the lines around it, as a percentage of the plate.
const LABEL_MARGIN_PERCENT = 3
const MAX_LABEL_WIDTH_PERCENT = 36

export const PLATE_SECTIONS: PlateSection[] = (() => {
  let start = 0
  return SHARES.map(({ group, share }) => {
    const end = start + share * 360
    const middle = ((start + end) / 2) * (Math.PI / 180)
    const halfAngle = ((end - start) / 2) * (Math.PI / 180)
    // The label's center is this far from the lines on either side, so half its width must fit in that.
    const roomToEdge = 50 * LABEL_DISTANCE * Math.sin(halfAngle)
    const section = {
      group,
      startDegrees: start,
      endDegrees: end,
      // 0° points up, so sine gives left-right and cosine gives up-down.
      labelLeftPercent: 50 + 50 * LABEL_DISTANCE * Math.sin(middle),
      labelTopPercent: 50 - 50 * LABEL_DISTANCE * Math.cos(middle),
      labelWidthPercent: Math.min(MAX_LABEL_WIDTH_PERCENT, 2 * (roomToEdge - LABEL_MARGIN_PERCENT)),
    }
    start = end
    return section
  })
})()

/**
 * A CSS conic-gradient that paints each section in its color. The lines between sections are drawn
 * separately (see .plate-divider) so they keep the same width all the way to the center.
 */
export function plateGradient(colorFor: (section: PlateSection) => string): string {
  const stops = PLATE_SECTIONS.map(
    (section) => `${colorFor(section)} ${section.startDegrees}deg ${section.endDegrees}deg`,
  )
  return `conic-gradient(${stops.join(', ')})`
}
