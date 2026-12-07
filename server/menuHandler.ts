// Answers GET /api/menu?hall=isr&date=YYYY-MM-DD&meal=Lunch with that meal's dishes (diets are applied on the page).
// Used by the Vite dev server locally and by the hosted function in api/menu.ts.

import { getHallMeal } from './diningMenu.js'
import type { RatingStore } from './ratingStore.js'
import { DINING_HALLS, findHall, MEALS, type HallMeal } from '../shared/menuTypes.js'

export interface ErrorBody {
  error: string
}

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const parsed = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)
}

// The page only asks for today and the next two days. Each new date costs a visit to EatSmart, so dates far
// from today are refused, and nobody can use this server to flood the university's site. The window is wide
// because the server's clock is in UTC, hours ahead of Illinois, and last week's menus help when testing.
export const DAYS_BACK = 7
export const DAYS_AHEAD = 14

/** The date (YYYY-MM-DD, in UTC) this many days from now. */
function dayFrom(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10)
}

/** Tells the ratings store which dishes are real, so they can be rated. The menu still loads if this fails. */
async function rememberDishes(menu: HallMeal, ratingStore: RatingStore | null): Promise<void> {
  if (!ratingStore) return
  try {
    await ratingStore.rememberDishes(menu.stations.flatMap((station) => station.dishes.map((dish) => dish.name)))
  } catch (error) {
    console.error("Couldn't remember the menu's dishes for ratings:", error)
  }
}

export interface MenuRequestOptions {
  /** Where menus come from; tests pass a saved menu instead of EatSmart. */
  getMenu?: typeof getHallMeal
  /** Learns the dishes of each menu fetched from EatSmart, so they can be rated. */
  ratingStore?: RatingStore | null
  now?: Date
}

/** Answers a menu request; the ratings store, if there is one, learns the dishes of each menu fetched from EatSmart. */
export async function handleMenuRequest(
  url: URL,
  { getMenu = getHallMeal, ratingStore = null, now = new Date() }: MenuRequestOptions = {},
): Promise<Response> {
  const hall = findHall(url.searchParams.get('hall'))
  const date = url.searchParams.get('date') ?? ''
  const meal = MEALS.find((name) => name === url.searchParams.get('meal'))
  if (!hall) {
    const hallIds = DINING_HALLS.map((candidate) => candidate.id).join(', ')
    return json({ error: `hall must be one of ${hallIds}` } satisfies ErrorBody, 400)
  }
  if (!isRealDate(date)) return json({ error: 'date must look like 2026-10-13' } satisfies ErrorBody, 400)
  const [earliest, latest] = [dayFrom(now, -DAYS_BACK), dayFrom(now, DAYS_AHEAD)]
  if (date < earliest || date > latest) {
    const error = `Menus are only available from ${earliest} to ${latest}, about a week back and two weeks ahead.`
    return json({ error } satisfies ErrorBody, 400)
  }
  if (!meal) return json({ error: `meal must be one of ${MEALS.join(', ')}` } satisfies ErrorBody, 400)
  // The hosting service caches each exact address, so `&x=1` or a different order would skip its cache and cost
  // a run of this server. The page always asks in this one form, so anything else is refused here, cheaply.
  const expected = new URLSearchParams({ hall: hall.id, date, meal }).toString()
  if (url.search !== `?${expected}`) {
    return json({ error: `Ask for /api/menu?${expected} with nothing else added` } satisfies ErrorBody, 400)
  }

  try {
    const menu = await getMenu(hall, date, meal, (fetched) => rememberDishes(fetched, ratingStore))
    // Let the hosting service's cache answer repeat visits for 30 minutes.
    return json(menu, 200, { 'Cache-Control': 'public, max-age=0, s-maxage=1800' })
  } catch (error) {
    console.error(`Loading the ${hall.shortName} menu failed:`, error)
    return json({ error: "Couldn't reach EatSmart, the university's menu site." } satisfies ErrorBody, 502)
  }
}
