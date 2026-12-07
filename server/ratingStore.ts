// Where dish ratings are kept: Upstash Redis when hosted, or memory during `npm run dev` and in tests.
// Each dish has a hash of device ID -> stars, so rating again replaces a device's earlier rating,
// and one more hash holds every dish's summary, so the page can load all averages in one request.
// The store also guards ratings: it remembers every dish on a menu the app has loaded, so a rating
// for a made-up dish can be refused, it remembers every device that has rated, so new ones can be limited,
// and it counts recent events (a device's ratings, a connection's new devices) for the limits.

import type { RatingSummaries, RatingSummary } from '../shared/ratingTypes.js'

export interface RatingStore {
  /**
   * Saves this device's rating of the dish, replacing any earlier one, remembers the device,
   * and returns the dish's new summary.
   */
  rate(dish: string, deviceId: string, stars: number): Promise<RatingSummary>
  summaries(): Promise<RatingSummaries>
  /** Notes dishes that were on a menu, so they can be rated. */
  rememberDishes(dishes: string[]): Promise<void>
  /** Whether the dish was on a menu the app loaded, or was already rated before menus were remembered. */
  isKnownDish(dish: string): Promise<boolean>
  /** Whether this device has rated anything since devices were remembered. */
  isKnownDevice(deviceId: string): Promise<boolean>
  /** Counts one more event for the key and returns how many it had in the current window. */
  countRecent(key: string, windowSeconds: number): Promise<number>
}

export function summarize(allStars: number[]): RatingSummary {
  const total = allStars.reduce((sum, stars) => sum + stars, 0)
  return { average: allStars.length === 0 ? 0 : total / allStars.length, count: allStars.length }
}

/** Counts events per key in a fixed window and returns the key's count so far, including this one. */
export type WindowCounter = (key: string, windowSeconds: number) => number

// Past this many keys, finished windows are dropped, so a flood from many addresses can't fill the memory.
const MAX_COUNTED_KEYS = 10_000

export function windowCounter(now: () => number = Date.now): WindowCounter {
  const windows = new Map<string, { count: number; resetsAt: number }>()
  return (key, windowSeconds) => {
    const time = now()
    if (windows.size > MAX_COUNTED_KEYS) {
      for (const [countedKey, window] of windows) if (window.resetsAt <= time) windows.delete(countedKey)
    }
    const current = windows.get(key)
    const window = current && current.resetsAt > time ? current : { count: 0, resetsAt: time + windowSeconds * 1000 }
    window.count += 1
    windows.set(key, window)
    return window.count
  }
}

export function memoryRatingStore(now: () => number = Date.now): RatingStore {
  const ratings = new Map<string, Map<string, number>>()
  const knownDishes = new Set<string>()
  const knownDevices = new Set<string>()
  const countRecent = windowCounter(now)
  return {
    async rate(dish, deviceId, stars) {
      const byDevice = ratings.get(dish) ?? new Map<string, number>()
      byDevice.set(deviceId, stars)
      ratings.set(dish, byDevice)
      knownDevices.add(deviceId)
      return summarize([...byDevice.values()])
    },
    async summaries() {
      return Object.fromEntries([...ratings].map(([dish, byDevice]) => [dish, summarize([...byDevice.values()])]))
    },
    async rememberDishes(dishes) {
      for (const dish of dishes) knownDishes.add(dish)
    },
    async isKnownDish(dish) {
      return knownDishes.has(dish) || ratings.has(dish)
    },
    async isKnownDevice(deviceId) {
      return knownDevices.has(deviceId)
    },
    async countRecent(key, windowSeconds) {
      return countRecent(key, windowSeconds)
    },
  }
}

const SUMMARIES_KEY = 'ratingSummaries'
const KNOWN_DISHES_KEY = 'knownDishes'
const KNOWN_DEVICES_KEY = 'knownDevices'
const dishKey = (dish: string) => `dishRatings:${dish}`
const recentKey = (key: string) => `recent:${key}`

/** A store in Upstash Redis, reached over its REST API. */
export function upstashRatingStore(restUrl: string, token: string): RatingStore {
  async function run(commands: string[][]): Promise<unknown[]> {
    const response = await fetch(`${restUrl}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
    })
    if (!response.ok) throw new Error(`Upstash answered ${response.status}`)
    const results = (await response.json()) as { result?: unknown; error?: string }[]
    return results.map((answer) => {
      if (answer.error) throw new Error(`Upstash: ${answer.error}`)
      return answer.result
    })
  }

  return {
    async rate(dish, deviceId, stars) {
      const [, allStars] = await run([
        ['HSET', dishKey(dish), deviceId, String(stars)],
        ['HVALS', dishKey(dish)],
        ['SADD', KNOWN_DEVICES_KEY, deviceId],
      ])
      const summary = summarize((allStars as string[]).map(Number))
      await run([['HSET', SUMMARIES_KEY, dish, JSON.stringify(summary)]])
      return summary
    },
    async summaries() {
      // HGETALL answers with a flat list: field, value, field, value...
      const [flat] = (await run([['HGETALL', SUMMARIES_KEY]])) as string[][]
      const summaries: RatingSummaries = {}
      for (let index = 0; index + 1 < flat.length; index += 2) {
        summaries[flat[index]] = JSON.parse(flat[index + 1]) as RatingSummary
      }
      return summaries
    },
    async rememberDishes(dishes) {
      if (dishes.length > 0) await run([['SADD', KNOWN_DISHES_KEY, ...dishes]])
    },
    async isKnownDish(dish) {
      const [onAMenu, alreadyRated] = await run([
        ['SISMEMBER', KNOWN_DISHES_KEY, dish],
        ['HEXISTS', SUMMARIES_KEY, dish],
      ])
      return onAMenu === 1 || alreadyRated === 1
    },
    async isKnownDevice(deviceId) {
      const [known] = await run([['SISMEMBER', KNOWN_DEVICES_KEY, deviceId]])
      return known === 1
    },
    async countRecent(key, windowSeconds) {
      // The first event in a window starts the count at 0 with an expiry; INCR keeps that expiry.
      const [, count] = await run([
        ['SET', recentKey(key), '0', 'EX', String(windowSeconds), 'NX'],
        ['INCR', recentKey(key)],
      ])
      return count as number
    },
  }
}

/**
 * The Upstash store named by the environment, or null if it isn't set up. Vercel's Upstash integration
 * names the variables KV_REST_API_*; Upstash's own instructions name them UPSTASH_REDIS_REST_*.
 */
export function ratingStoreFromEnvironment(env: Record<string, string | undefined>): RatingStore | null {
  const restUrl = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  if (!restUrl?.startsWith('https://') || !token) return null
  return upstashRatingStore(restUrl, token)
}
