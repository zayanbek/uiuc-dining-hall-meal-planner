// The viewer's own dish ratings, saved on this device, and everyone's ratings from /api/ratings.
// Each device gets a random ID the first time it rates, so the server keeps one rating per device per dish.

import { isValidStars, type RatingSummaries, type RatingSummary } from '../shared/ratingTypes.ts'

/** Stars the viewer gave, by dish name. */
export type MyRatings = Record<string, number>

const RATINGS_KEY = 'myRatings'
const DEVICE_ID_KEY = 'ratingDeviceId'

/** The saved ratings, keeping only whole numbers of stars from 1 to 5. */
export function parseMyRatings(saved: string | null): MyRatings {
  try {
    const parsed: unknown = JSON.parse(saved ?? '{}')
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([, stars]) => isValidStars(stars)))
  } catch {
    return {}
  }
}

export function loadMyRatings(): MyRatings {
  try {
    return parseMyRatings(localStorage.getItem(RATINGS_KEY))
  } catch {
    return {}
  }
}

export function saveMyRatings(ratings: MyRatings): void {
  try {
    localStorage.setItem(RATINGS_KEY, JSON.stringify(ratings))
  } catch {
    // Not remembering is fine; the rating still reaches everyone's average.
  }
}

/** This device's rating ID, made the first time it is needed. */
export function deviceId(): string {
  try {
    const saved = localStorage.getItem(DEVICE_ID_KEY)
    if (saved) return saved
    const made = crypto.randomUUID()
    localStorage.setItem(DEVICE_ID_KEY, made)
    return made
  } catch {
    return crypto.randomUUID()
  }
}

async function readAnswer<T>(response: Response): Promise<T> {
  const body = await response.json()
  if (!response.ok) throw new Error(body.error ?? `The server answered ${response.status}`)
  return body as T
}

export async function fetchRatingSummaries(signal: AbortSignal): Promise<RatingSummaries> {
  return readAnswer(await fetch('/api/ratings', { signal }))
}

/** Sends the viewer's rating and returns the dish's new summary. */
export async function submitRating(dish: string, stars: number): Promise<RatingSummary> {
  const response = await fetch('/api/ratings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dish, stars, deviceId: deviceId() }),
  })
  return readAnswer(response)
}

/** "4.5", or "4" when the average is a whole number. */
function formatStars(stars: number): string {
  return Number.isInteger(stars) ? String(stars) : stars.toFixed(1)
}

/** "3.8★ from 5 people", rounded to one decimal. */
function everyoneLabel(summary: RatingSummary): string {
  const people = `${summary.count} ${summary.count === 1 ? 'person' : 'people'}`
  return `${formatStars(Math.round(summary.average * 10) / 10)}★ from ${people}`
}

export interface RatedDish {
  name: string
  myStars: number
}

/** Every dish the viewer has rated, for the Log tab: their highest-rated first, then A to Z. */
export function ratedDishes(myRatings: MyRatings): RatedDish[] {
  return Object.entries(myRatings)
    .map(([name, myStars]) => ({ name, myStars }))
    .sort((a, b) => b.myStars - a.myStars || a.name.localeCompare(b.name))
}

/** The rated dishes whose names contain the search, ignoring capitals and spaces around it; all of them when empty. */
export function searchRatedDishes(dishes: RatedDish[], search: string): RatedDish[] {
  const wanted = search.trim().toLowerCase()
  return wanted ? dishes.filter((dish) => dish.name.toLowerCase().includes(wanted)) : dishes
}

/** "4★ you · 3.8★ from 5 people", or whichever half is known; null when nobody has rated the dish. */
export function ratingLabel(myStars: number | undefined, summary: RatingSummary | undefined): string | null {
  const parts: string[] = []
  if (myStars !== undefined) parts.push(`${myStars}★ you`)
  if (summary && summary.count > 0) parts.push(everyoneLabel(summary))
  return parts.length > 0 ? parts.join(' · ') : null
}
