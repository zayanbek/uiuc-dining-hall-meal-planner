// The shareable picture of "Your week on a plate": what it says, how it is drawn, and how it leaves the phone.

import { findHall } from '../../shared/menuTypes.ts'
import { weekLabel, type WeekRecap } from './weekRecap.ts'

/** One stat on the picture: a big value with a smaller line under it. */
export interface ShareStat {
  value: string
  label: string
}

export interface ShareContent {
  dates: string
  stats: ShareStat[]
  lovedDishes: string[]
  /** How many loved dishes didn't fit, for an "and 2 more" line. */
  moreLovedDishes: number
}

/** At most this many loved dishes are named on the picture. */
export const SHARE_LOVED_DISHES = 4

export const SHARE_FILE_NAME = 'my-week-on-a-plate.png'

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/** The words on the picture, in order; the same stats as the slides. */
export function shareContent(recap: WeekRecap, dailyProteinTarget: number): ShareContent {
  const hallName = findHall(recap.topHall.hall)?.shortName ?? recap.topHall.hall
  const stats: ShareStat[] = [
    {
      value: String(recap.mealCount),
      label:
        recap.hallCount === 1
          ? `${recap.mealCount === 1 ? 'meal' : 'meals'}, all at ${hallName}`
          : `${recap.mealCount === 1 ? 'meal' : 'meals'} at ${recap.hallCount} dining halls`,
    },
  ]
  if (recap.hallCount > 1) {
    stats.push({ value: hallName, label: `go-to hall · ${recap.topHall.mealCount} of ${recap.mealCount} meals` })
  }
  stats.push(
    {
      value: `${recap.averageProteinGrams} g`,
      label: `protein a day · ${dailyProteinTarget} g target on ${recap.proteinTargetDays} of 7 days`,
    },
    { value: recap.averageCalories.toLocaleString(), label: `calories a day · ${plural(recap.daysLogged, 'day')} logged` },
  )
  return {
    dates: weekLabel(recap.week),
    stats,
    lovedDishes: recap.lovedNewDishes.slice(0, SHARE_LOVED_DISHES),
    moreLovedDishes: Math.max(0, recap.lovedNewDishes.length - SHARE_LOVED_DISHES),
  }
}

// The picture is story-sized: 1080 × 1920.
const WIDTH = 1080
const HEIGHT = 1920
const MARGIN = 96
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'

/** The text cut to fit `maxWidth`, ending in "…" if it had to be cut. */
function fitted(context: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (context.measureText(text).width <= maxWidth) return text
  let cut = text
  while (cut.length > 1 && context.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}

/** Draws the picture and returns it as a PNG file. */
export async function makeShareImage(content: ShareContent): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error("This browser can't draw the picture.")

  // The slides' colors: Illinois blue into purple into a burnt orange.
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT)
  background.addColorStop(0, '#13294b')
  background.addColorStop(0.55, '#3b2a6e')
  background.addColorStop(1, '#a14a0c')
  context.fillStyle = background
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const textWidth = WIDTH - MARGIN * 2
  const write = (text: string, y: number, size: number, weight: number, alpha = 1) => {
    context.font = `${weight} ${size}px ${FONT}`
    context.fillStyle = `rgb(255 255 255 / ${alpha})`
    context.fillText(fitted(context, text, textWidth), MARGIN, y)
  }

  context.textBaseline = 'alphabetic'
  let y = 230
  write('🎁 Your week on a plate', y, 56, 600, 0.9)
  y += 110
  write(content.dates, y, 96, 800)
  y += 70

  for (const stat of content.stats) {
    y += 150
    write(stat.value, y, 120, 800)
    y += 64
    write(stat.label, y, 40, 500, 0.85)
  }

  if (content.lovedDishes.length > 0) {
    y += 130
    write(content.lovedDishes.length === 1 ? '⭐ A new dish you loved' : '⭐ New dishes you loved', y, 48, 700)
    for (const dish of content.lovedDishes) {
      y += 62
      write(dish, y, 42, 500, 0.9)
    }
    if (content.moreLovedDishes > 0) {
      y += 62
      write(`and ${content.moreLovedDishes} more`, y, 38, 500, 0.75)
    }
  }

  write('Dining Hall Meal Planner', HEIGHT - 150, 44, 700)
  write('isr-meal-planner.vercel.app', HEIGHT - 90, 36, 500, 0.75)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error("This browser couldn't make the picture.")
  return new File([blob], SHARE_FILE_NAME, { type: 'image/png' })
}

/**
 * Opens the phone's share sheet with the picture, or downloads it where pictures can't be shared (most laptops).
 * Must be called straight from a tap: Safari only opens the share sheet then. Resolves to what happened.
 */
export async function shareOrDownload(file: File): Promise<'shared' | 'cancelled' | 'downloaded'> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My week on a plate' })
      return 'shared'
    } catch (error) {
      // Closing the share sheet without picking anything is not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      throw error
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // The download has started by the next tick; the link's memory can go.
  setTimeout(() => URL.revokeObjectURL(url), 0)
  return 'downloaded'
}
