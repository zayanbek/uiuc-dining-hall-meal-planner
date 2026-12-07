// Checks that bad requests, including dates far from today, are turned away before anything is fetched from
// EatSmart, and that a loaded menu's dishes become ratable.

import { describe, expect, it } from 'vitest'
import { handleMenuRequest, type MenuRequestOptions } from './menuHandler.ts'
import { memoryRatingStore } from './ratingStore.ts'
import type { HallMeal } from '../shared/menuTypes.ts'

const dish = (name: string) => ({ name, category: 'Entrées', traits: [], nutrition: null, ingredients: null })
const parDinner: HallMeal = {
  hall: 'par',
  date: '2026-11-19',
  meal: 'Dinner',
  stations: [{ stationName: 'Grill', dishes: [dish('Vegetarian Jambalaya'), dish('Chop Chae')] }],
}
const parDinnerUrl = new URL('http://localhost/api/menu?hall=par&date=2026-11-19&meal=Dinner')

/** Serves the saved PAR dinner as if it had just come from EatSmart. */
const fetchParDinner: MenuRequestOptions['getMenu'] = async (_hall, _date, _meal, whenFetched) => {
  await whenFetched?.(parDinner)
  return parDinner
}

// Mid-morning in Illinois on Thursday, Nov 19, 2026 (already the afternoon in UTC).
const thursdayMorning = new Date('2026-11-19T15:00:00Z')

async function errorFor(query: string): Promise<{ status: number; error: string }> {
  const response = await handleMenuRequest(new URL(`http://localhost/api/menu?${query}`), { now: thursdayMorning })
  return { status: response.status, error: ((await response.json()) as { error: string }).error }
}

describe('handleMenuRequest', () => {
  it('rejects halls that are not one of the four dining halls', async () => {
    expect(await errorFor('hall=fieldofgreens&date=2026-11-19&meal=Lunch')).toEqual({
      status: 400,
      error: 'hall must be one of isr, ike, par, lar',
    })
    expect((await errorFor('date=2026-11-19&meal=Lunch')).status).toBe(400)
  })

  it('rejects impossible dates and unknown meals', async () => {
    expect((await errorFor('hall=par&date=2026-02-30&meal=Lunch')).error).toBe('date must look like 2026-10-13')
    expect((await errorFor('hall=par&date=2026-11-19&meal=Brunch')).status).toBe(400)
  })

  it('refuses dates far from today without asking EatSmart, but serves a week back to two weeks ahead', async () => {
    let eatSmartVisits = 0
    const statusFor = async (date: string) => {
      const url = new URL(`http://localhost/api/menu?hall=par&date=${date}&meal=Dinner`)
      const getMenu = async () => {
        eatSmartVisits++
        return { ...parDinner, date }
      }
      return (await handleMenuRequest(url, { getMenu, now: thursdayMorning })).status
    }
    expect(await statusFor('2027-11-19')).toBe(400)
    expect(await statusFor('2026-10-19')).toBe(400)
    expect(await statusFor('2026-11-11')).toBe(400)
    expect(await statusFor('2026-12-04')).toBe(400)
    expect(eatSmartVisits).toBe(0)

    for (const date of ['2026-11-12', '2026-11-19', '2026-11-21', '2026-12-03']) expect(await statusFor(date)).toBe(200)
    expect(eatSmartVisits).toBe(4)
    expect((await errorFor('hall=par&date=2027-11-19&meal=Dinner')).error).toBe(
      'Menus are only available from 2026-11-12 to 2026-12-03, about a week back and two weeks ahead.',
    )
  })

  it("serves the page's next three days late in the evening in Illinois, when UTC is already tomorrow", async () => {
    // 11 PM Thursday in Illinois is 5 AM Friday in UTC.
    const lateThursday = new Date('2026-11-20T05:00:00Z')
    for (const date of ['2026-11-19', '2026-11-20', '2026-11-21']) {
      const url = new URL(`http://localhost/api/menu?hall=par&date=${date}&meal=Dinner`)
      const response = await handleMenuRequest(url, { getMenu: async () => parDinner, now: lateThursday })
      expect(response.status).toBe(200)
    }
  })

  it('refuses an address with anything added or reordered, without asking EatSmart', async () => {
    let eatSmartVisits = 0
    const getMenu: MenuRequestOptions['getMenu'] = async () => {
      eatSmartVisits++
      return parDinner
    }
    for (const query of [
      'hall=par&date=2026-11-19&meal=Dinner&x=3581',
      'meal=Dinner&hall=par&date=2026-11-19',
      'hall=par&date=2026-11-19&meal=Dinner&hall=isr',
    ]) {
      const response = await handleMenuRequest(new URL(`http://localhost/api/menu?${query}`), {
        getMenu,
        now: thursdayMorning,
      })
      expect(response.status).toBe(400)
    }
    expect(eatSmartVisits).toBe(0)
  })

  it("remembers a loaded menu's dishes so they can be rated", async () => {
    const store = memoryRatingStore()
    const response = await handleMenuRequest(parDinnerUrl, {
      getMenu: fetchParDinner,
      ratingStore: store,
      now: thursdayMorning,
    })
    expect(response.status).toBe(200)
    expect(await store.isKnownDish('Chop Chae')).toBe(true)
    expect(await store.isKnownDish('Free Pizza Forever')).toBe(false)
  })

  it("still serves the menu when the ratings database can't be reached", async () => {
    const brokenStore = { ...memoryRatingStore(), rememberDishes: () => Promise.reject(new Error('offline')) }
    const response = await handleMenuRequest(parDinnerUrl, {
      getMenu: fetchParDinner,
      ratingStore: brokenStore,
      now: thursdayMorning,
    })
    expect(response.status).toBe(200)
    expect(((await response.json()) as HallMeal).stations[0].dishes).toHaveLength(2)
  })
})
