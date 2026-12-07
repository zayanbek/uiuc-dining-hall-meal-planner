// Checks that ratings are validated, that rating again replaces a device's earlier rating, that only dishes
// on a real menu can be rated, that a connection can bring in only a few new devices a day while devices that
// rated before keep rating, that junk addresses and floods are turned away without using the database, and
// that a server without a database says so instead of crashing.

import { describe, expect, it } from 'vitest'
import {
  handleRatingsRequest,
  NEW_DEVICES_PER_DAY,
  RATING_WINDOW_MINUTES,
  RATINGS_PER_WINDOW,
  serverMemory,
  UNFAMILIAR_REQUESTS_PER_WINDOW,
  type ServerMemory,
} from './ratingsHandler.ts'
import { memoryRatingStore, ratingStoreFromEnvironment, type RatingStore } from './ratingStore.ts'

const PHONE_A = '0b8f6a52-3c1e-4f8e-9a7d-2f6c1e5b9d01'
const PHONE_B = '7d2e9c41-8a6b-4c3f-b1e5-9f0a2d4c6e82'

function post(body: unknown, connection = '203.0.113.7'): Request {
  return new Request('http://localhost/api/ratings', {
    method: 'POST',
    headers: { 'x-real-ip': connection },
    body: JSON.stringify(body),
  })
}

/** A store that has seen these dishes on a menu. */
async function storeKnowing(dishes: string[], now?: () => number): Promise<RatingStore> {
  const store = memoryRatingStore(now)
  await store.rememberDishes(dishes)
  return store
}

/** A store that counts every time it is used, to check that refused requests never reach the database. */
function countingUses(store: RatingStore): { store: RatingStore; uses: () => number } {
  let uses = 0
  const counted = Object.fromEntries(
    Object.entries(store).map(([name, method]) => [
      name,
      (...args: unknown[]) => {
        uses++
        return (method as (...args: unknown[]) => unknown)(...args)
      },
    ]),
  ) as unknown as RatingStore
  return { store: counted, uses: () => uses }
}

const get = (address = 'http://localhost/api/ratings') => new Request(address)

/** Answers one request on a fresh copy of the server, unless the memory of one is passed. */
const answer = (request: Request, store: RatingStore | null, memory: ServerMemory = serverMemory()) =>
  handleRatingsRequest(request, store, { memory })

const ONE_DAY = 24 * 60 * 60_000
const SPAMMER_WIFI = '203.0.113.7'

/** A script posing as a new phone each time. */
const fakePhone = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`

describe('handleRatingsRequest', () => {
  it('averages ratings from different phones, and a second rating replaces the first', async () => {
    const store = await storeKnowing(['Chicken Biryani'])
    await answer(post({ dish: 'Chicken Biryani', stars: 2, deviceId: PHONE_A }), store)
    await answer(post({ dish: 'Chicken Biryani', stars: 4, deviceId: PHONE_A }), store)
    const response = await answer(post({ dish: 'Chicken Biryani', stars: 5, deviceId: PHONE_B }), store)
    expect(await response.json()).toEqual({ average: 4.5, count: 2 })
    expect(await (await answer(get(), store)).json()).toEqual({
      'Chicken Biryani': { average: 4.5, count: 2 },
    })
  })

  it('rejects ratings that are out of range, missing a dish, or from a made-up device', async () => {
    const store = await storeKnowing(['Rice'])
    const statusFor = async (body: unknown) => (await answer(post(body), store)).status
    expect(await statusFor({ dish: 'Rice', stars: 6, deviceId: PHONE_A })).toBe(400)
    expect(await statusFor({ dish: 'Rice', stars: 3.5, deviceId: PHONE_A })).toBe(400)
    expect(await statusFor({ dish: '  ', stars: 3, deviceId: PHONE_A })).toBe(400)
    expect(await statusFor({ dish: 'Rice', stars: 3, deviceId: 'me' })).toBe(400)
    expect(await (await answer(get(), store)).json()).toEqual({})
  })

  it('refuses a dish that was never on a menu, but still takes one rated before menus were remembered', async () => {
    const store = await storeKnowing(['Rice'])
    const madeUp = await answer(post({ dish: 'Free Pizza Forever', stars: 5, deviceId: PHONE_A }), store)
    expect(madeUp.status).toBe(400)
    expect(await (await answer(get(), store)).json()).toEqual({})

    // A dish rated earlier is in the summaries already, so later ratings of it still count.
    await store.rate('Old Favorite Curry', PHONE_A, 4)
    const earlier = await answer(post({ dish: 'Old Favorite Curry', stars: 2, deviceId: PHONE_B }), store)
    expect(await earlier.json()).toEqual({ average: 3, count: 2 })
  })

  it('stops a script inventing new phones on one connection after 10 a day, but not another connection', async () => {
    let clock = 0
    const store = await storeKnowing(['Rice'], () => clock)
    const memory = serverMemory(() => clock)
    const statuses: number[] = []
    for (let index = 0; index <= NEW_DEVICES_PER_DAY; index++) {
      const rating = post({ dish: 'Rice', stars: 1, deviceId: fakePhone(index) }, SPAMMER_WIFI)
      statuses.push((await answer(rating, store, memory)).status)
    }
    expect(statuses.slice(0, NEW_DEVICES_PER_DAY).every((status) => status === 200)).toBe(true)
    expect(statuses[NEW_DEVICES_PER_DAY]).toBe(429)
    expect(await (await answer(get(), store)).json()).toEqual({ Rice: { average: 1, count: NEW_DEVICES_PER_DAY } })

    const studentOnCellular = post({ dish: 'Rice', stars: 5, deviceId: PHONE_A }, '198.51.100.20')
    expect((await answer(studentOnCellular, store, memory)).status).toBe(200)

    clock += ONE_DAY
    const tomorrow = post({ dish: 'Rice', stars: 1, deviceId: fakePhone(99) }, SPAMMER_WIFI)
    expect((await answer(tomorrow, store, memory)).status).toBe(200)
  })

  it('lets a phone that rated before keep rating while someone on the same Wi-Fi spams', async () => {
    const store = await storeKnowing(['Rice', 'Dal Makhani'])
    const memory = serverMemory()
    const beforeSpam = post({ dish: 'Rice', stars: 4, deviceId: PHONE_A }, SPAMMER_WIFI)
    expect((await answer(beforeSpam, store, memory)).status).toBe(200)
    for (let index = 0; index < 200; index++) {
      await answer(post({ dish: 'Rice', stars: 1, deviceId: fakePhone(index) }, SPAMMER_WIFI), store, memory)
    }
    const afterSpam = post({ dish: 'Dal Makhani', stars: 5, deviceId: PHONE_A }, SPAMMER_WIFI)
    expect((await answer(afterSpam, store, memory)).status).toBe(200)

    // On another copy of the server, the database still knows the phone, once the spam is under the copy's count.
    const otherCopy = serverMemory()
    for (let index = 0; index < 30; index++) {
      await answer(post({ dish: 'Rice', stars: 1, deviceId: fakePhone(500 + index) }, SPAMMER_WIFI), store, otherCopy)
    }
    const onOtherCopy = post({ dish: 'Rice', stars: 3, deviceId: PHONE_A }, SPAMMER_WIFI)
    expect((await answer(onOtherCopy, store, otherCopy)).status).toBe(200)
  })

  it('slows down one phone sending too many ratings in a few minutes, until the window ends', async () => {
    let clock = 0
    const store = await storeKnowing(['Rice'], () => clock)
    const memory = serverMemory(() => clock)
    const statuses: number[] = []
    for (let index = 0; index <= RATINGS_PER_WINDOW; index++) {
      const rating = post({ dish: 'Rice', stars: 1 + (index % 5), deviceId: PHONE_A })
      statuses.push((await answer(rating, store, memory)).status)
    }
    expect(statuses.slice(0, RATINGS_PER_WINDOW).every((status) => status === 200)).toBe(true)
    expect(statuses[RATINGS_PER_WINDOW]).toBe(429)
    clock += RATING_WINDOW_MINUTES * 60_000
    expect((await answer(post({ dish: 'Rice', stars: 3, deviceId: PHONE_A }), store, memory)).status).toBe(200)
  })

  it('turns a flood of made-up phones away on this server, without using the database', async () => {
    const { store, uses } = countingUses(await storeKnowing(['Rice']))
    const memory = serverMemory()
    for (let index = 0; index < UNFAMILIAR_REQUESTS_PER_WINDOW; index++) {
      await answer(post({ dish: 'Rice', stars: 1, deviceId: fakePhone(index) }), store, memory)
    }
    const usesBeforeFlood = uses()
    for (let index = 0; index < 100; index++) {
      const flood = await answer(post({ dish: 'Rice', stars: 1, deviceId: fakePhone(1000 + index) }), store, memory)
      expect(flood.status).toBe(429)
    }
    expect(uses()).toBe(usesBeforeFlood)
  })

  it('refuses addresses with anything added, so they cannot skip the cache, without using the database', async () => {
    const { store, uses } = countingUses(await storeKnowing(['Rice']))
    expect((await answer(get('http://localhost/api/ratings?x=3581'), store)).status).toBe(400)
    const junkPost = new Request('http://localhost/api/ratings?x=1', {
      method: 'POST',
      body: JSON.stringify({ dish: 'Rice', stars: 5, deviceId: PHONE_A }),
    })
    expect((await answer(junkPost, store)).status).toBe(400)
    expect(uses()).toBe(0)
  })

  it('says ratings are not set up when there is no database', async () => {
    expect(ratingStoreFromEnvironment({})).toBeNull()
    const response = await answer(get(), null)
    expect(response.status).toBe(503)
  })
})
