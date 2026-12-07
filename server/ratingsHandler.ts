// Answers /api/ratings: GET returns every dish's average rating, POST saves one device's rating of one dish,
// if the dish was on a real menu and the limits below allow it.
// Used by the Vite dev server locally and by the hosted function in api/ratings.ts.

import { isValidStars, MAX_DISH_NAME_LENGTH, type RatingRequest } from '../shared/ratingTypes.js'
import type { ErrorBody } from './menuHandler.js'
import { windowCounter, type RatingStore, type WindowCounter } from './ratingStore.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A device's new rating of a dish replaces its old one, so the only way to stack votes is to make up new device
// IDs. Each connection (IP address) may bring in only a few new devices a day. Devices that have rated before
// are limited only per device, so on shared campus Wi-Fi a spammer can't stop anyone else who already rates.
export const NEW_DEVICES_PER_DAY = 10
export const RATINGS_PER_WINDOW = 20
export const RATING_WINDOW_MINUTES = 10
// Each copy of this server also counts, in memory, requests from devices it hasn't seen rate, so a flood of
// made-up devices is turned away without spending database commands. Far above what a dorm's Wi-Fi sends.
export const UNFAMILIAR_REQUESTS_PER_WINDOW = 60
const DAY_SECONDS = 24 * 60 * 60
const WINDOW_SECONDS = RATING_WINDOW_MINUTES * 60

/**
 * The connection's IP address. Vercel sets x-real-ip itself, so a request can't pick its own;
 * during `npm run dev` there is none, and every request counts as the same connection.
 */
function connectionOf(request: Request): string {
  return request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local'
}

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

const error = (message: string, status: number) => json({ error: message } satisfies ErrorBody, status)

/** The rating in the request body, or a message saying what is wrong with it. */
export function parseRatingRequest(body: unknown): RatingRequest | string {
  if (typeof body !== 'object' || body === null) return 'The body must be a JSON object'
  const { dish, stars, deviceId } = body as Record<string, unknown>
  if (typeof dish !== 'string' || dish.trim() === '' || dish.length > MAX_DISH_NAME_LENGTH) {
    return `dish must be a dish name of 1 to ${MAX_DISH_NAME_LENGTH} characters`
  }
  if (!isValidStars(stars)) return 'stars must be a whole number from 1 to 5'
  if (typeof deviceId !== 'string' || !UUID.test(deviceId)) return 'deviceId must be a UUID'
  return { dish: dish.trim(), stars, deviceId }
}

/** What this copy of the server remembers between requests, in memory. */
export interface ServerMemory {
  count: WindowCounter
  /** Devices that have rated on this copy, so they skip the count of unfamiliar requests. */
  devicesSeen: Set<string>
}

// Past this many, the remembered devices start over, so a flood can't fill the memory.
const MAX_DEVICES_SEEN = 10_000

export function serverMemory(now?: () => number): ServerMemory {
  return { count: windowCounter(now), devicesSeen: new Set() }
}

const thisServer = serverMemory()

/** Why this rating can't be saved now, or null if the limits allow it. */
async function limitReached(
  rating: RatingRequest,
  connection: string,
  store: RatingStore,
  memory: ServerMemory,
): Promise<string | null> {
  const tooFast = `You've rated a lot of dishes in a few minutes. Try again in ${RATING_WINDOW_MINUTES} minutes.`
  const familiarHere = memory.devicesSeen.has(rating.deviceId)
  if (!familiarHere && memory.count(`unfamiliar:${connection}`, WINDOW_SECONDS) > UNFAMILIAR_REQUESTS_PER_WINDOW) {
    return tooFast
  }
  const isNewDevice = !familiarHere && !(await store.isKnownDevice(rating.deviceId))
  if (isNewDevice && (await store.countRecent(`newDevices:${connection}`, DAY_SECONDS)) > NEW_DEVICES_PER_DAY) {
    const tryLater = 'Try again tomorrow, or on cellular data.'
    return `Too many new phones have started rating from this internet connection today. ${tryLater}`
  }
  const deviceKey = `device:${rating.deviceId}`
  const tooMany =
    memory.count(deviceKey, WINDOW_SECONDS) > RATINGS_PER_WINDOW ||
    (await store.countRecent(deviceKey, WINDOW_SECONDS)) > RATINGS_PER_WINDOW
  return tooMany ? tooFast : null
}

export interface RatingsRequestOptions {
  /** This server's memory of recent requests; tests pass a fresh one. */
  memory?: ServerMemory
}

export async function handleRatingsRequest(
  request: Request,
  store: RatingStore | null,
  { memory = thisServer }: RatingsRequestOptions = {},
): Promise<Response> {
  // The hosting service caches each exact address, so `?x=1` would skip its cache and cost a database command.
  // The page never adds anything, so such addresses are refused before the database is used.
  if (new URL(request.url).search !== '') return error('Ask for /api/ratings with nothing added', 400)
  if (!store) return error("Ratings aren't set up on this server yet.", 503)
  try {
    if (request.method === 'GET') {
      // A short cache keeps busy moments cheap; the page adds the viewer's own new rating itself.
      return json(await store.summaries(), 200, { 'Cache-Control': 'public, max-age=0, s-maxage=30' })
    }
    if (request.method === 'POST') {
      const body: unknown = await request.json().catch(() => null)
      const rating = parseRatingRequest(body)
      if (typeof rating === 'string') return error(rating, 400)
      const limit = await limitReached(rating, connectionOf(request), store, memory)
      if (limit) return error(limit, 429)
      if (!(await store.isKnownDish(rating.dish))) return error(`"${rating.dish}" isn't on any dining hall menu.`, 400)
      const summary = await store.rate(rating.dish, rating.deviceId, rating.stars)
      if (memory.devicesSeen.size >= MAX_DEVICES_SEEN) memory.devicesSeen.clear()
      memory.devicesSeen.add(rating.deviceId)
      return json(summary, 200)
    }
    return error('Use GET or POST', 405)
  } catch (failure) {
    console.error('Ratings request failed:', failure)
    return error("Couldn't reach the ratings database.", 502)
  }
}
