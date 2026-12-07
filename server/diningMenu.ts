// Builds one meal's menu for a dining hall: every station's dishes with their labels, nutrition, and
// ingredients. Diets are applied on the page, so one cached copy serves every viewer.

import { EatSmartSession } from './eatSmartClient.js'
import type { DiningHall, Dish, HallMeal, Meal, StationDishes } from '../shared/menuTypes.js'
import {
  parseMenuItems,
  parseMenuLinks,
  parseNutritionLabel,
  parseStations,
  type RawMenuItem,
  type Station,
} from './parseEatSmart.js'

const CACHE_MINUTES = 30
// Enough to cut a long station's wait a lot without opening dozens of sessions on EatSmart at once.
const LABELS_PER_SESSION = 6

const cache = new Map<string, { menu: Promise<HallMeal>; expiresAt: number }>()

/**
 * The menu for one meal, reusing a recent answer so EatSmart is not asked again on every visit.
 * `whenFetched` runs only when the menu really came from EatSmart, not when the recent answer is reused.
 */
export function getHallMeal(
  hall: DiningHall,
  date: string,
  meal: Meal,
  whenFetched?: (menu: HallMeal) => Promise<void>,
): Promise<HallMeal> {
  const key = `${hall.id} ${date} ${meal}`
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.menu
  const menu = fetchHallMeal(hall, date, meal).then(async (fetched) => {
    await whenFetched?.(fetched)
    return fetched
  })
  cache.set(key, { menu, expiresAt: Date.now() + CACHE_MINUTES * 60_000 })
  // Do not keep a failure around; the next visit should try again.
  menu.catch(() => cache.delete(key))
  return menu
}

async function fetchHallMeal(hall: DiningHall, date: string, meal: Meal): Promise<HallMeal> {
  const stations = parseStations(await (await EatSmartSession.open()).selectDiningHall(hall.eatSmartOid))
  const results = await Promise.all(stations.map((station) => fetchStationMeal(station, date, meal)))
  return { hall: hall.id, date, meal, stations: results.filter((station) => station.dishes.length > 0) }
}

/**
 * Each station gets its own session, because EatSmart only shows a dish's nutrition label
 * while the session is still on the menu that dish came from. A session answers one label at a time,
 * so a long station's labels are split over extra sessions on the same menu to load side by side.
 */
async function fetchStationMeal(station: Station, date: string, meal: Meal): Promise<StationDishes> {
  const session = await EatSmartSession.open()
  const link = parseMenuLinks(await session.selectStation(station.oid)).find(
    (candidate) => candidate.date === date && candidate.meal === meal,
  )
  if (!link) return { stationName: station.name, dishes: [] }
  // Stations sometimes list the same dish twice; keep the first.
  const rawItems = parseMenuItems(await session.selectMenu(link.menuOid)).filter(
    (item, index, all) => all.findIndex((other) => other.name === item.name) === index,
  )
  const batches: RawMenuItem[][] = []
  for (let start = 0; start < rawItems.length; start += LABELS_PER_SESSION) {
    batches.push(rawItems.slice(start, start + LABELS_PER_SESSION))
  }
  const dishBatches = await Promise.all(
    batches.map(async (batch, index) => {
      // If an extra session cannot be opened, the first one fetches this batch too, just more slowly.
      const batchSession =
        index === 0 ? session : await openSessionOnMenu(station.oid, link.menuOid).catch(() => session)
      return Promise.all(batch.map((raw) => fetchDish(raw, link.menuOid, batchSession)))
    }),
  )
  return { stationName: station.name, dishes: dishBatches.flat() }
}

async function openSessionOnMenu(stationOid: number, menuOid: number): Promise<EatSmartSession> {
  const session = await EatSmartSession.open()
  await session.selectStation(stationOid)
  await session.selectMenu(menuOid)
  return session
}

async function fetchDish(raw: RawMenuItem, menuOid: number, session: EatSmartSession): Promise<Dish> {
  const base = { name: raw.name, category: raw.category, traits: raw.traits }
  try {
    return { ...base, ...parseNutritionLabel(await session.nutritionLabel(raw.detailOid, menuOid)) }
  } catch {
    // The diet rules treat a missing ingredient list as something to check by hand.
    return { ...base, nutrition: null, ingredients: null }
  }
}
