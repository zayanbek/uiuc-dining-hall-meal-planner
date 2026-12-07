// Finds where the viewer's favorite dishes are served today, across every hall, for the favorites card on Plan.

import { DINING_HALLS, MEALS, type HallId, type MealMenu, type Meal, type Verdict } from '../shared/menuTypes.ts'

/** One place a favorite is served: a hall at a meal. */
export interface FavoriteSighting {
  hall: HallId
  meal: Meal
  stationName: string
  verdict: Verdict
}

/** A favorite dish and every hall and meal serving it, earliest meal first. */
export interface FavoriteAlert {
  dishName: string
  sightings: FavoriteSighting[]
}

const mealOrder = (meal: Meal) => MEALS.indexOf(meal)
const hallOrder = (hall: HallId) => DINING_HALLS.findIndex((known) => known.id === hall)

/**
 * Groups the favorites found in the given menus by dish. A dish served at two stations of the same
 * hall and meal counts once. Dishes come in the order you can first eat them, then by name.
 */
export function findFavoriteAlerts(menus: MealMenu[], favorites: Set<string>): FavoriteAlert[] {
  const byDish = new Map<string, FavoriteSighting[]>()
  for (const menu of menus) {
    for (const station of menu.stations) {
      for (const item of station.items) {
        if (!favorites.has(item.name)) continue
        const sightings = byDish.get(item.name) ?? []
        if (sightings.some((seen) => seen.hall === menu.hall && seen.meal === menu.meal)) continue
        sightings.push({ hall: menu.hall, meal: menu.meal, stationName: station.stationName, verdict: item.verdict })
        byDish.set(item.name, sightings)
      }
    }
  }

  const alerts = [...byDish].map(([dishName, sightings]) => ({
    dishName,
    sightings: sightings.toSorted((a, b) => mealOrder(a.meal) - mealOrder(b.meal) || hallOrder(a.hall) - hallOrder(b.hall)),
  }))
  return alerts.toSorted(
    (a, b) => mealOrder(a.sightings[0].meal) - mealOrder(b.sightings[0].meal) || a.dishName.localeCompare(b.dishName),
  )
}

/** Where this visit's favorites slide-out is: never shown yet, showing now, or closed for the rest of the visit. */
export type FavoritePopUpState = 'not shown' | 'open' | 'closed'

/**
 * Whether Plan may slide out the favorites it finds (or keep showing them): only once per visit, never while
 * the welcome card still needs a diet, and never after the viewer turned pop-ups off.
 */
export function canPopUpFavorites({
  popUpsOn,
  popUpState,
  welcomePending,
}: {
  popUpsOn: boolean
  popUpState: FavoritePopUpState
  welcomePending: boolean
}): boolean {
  return popUpsOn && popUpState !== 'closed' && !welcomePending
}

/** How many favorites fit the viewer's diet somewhere today; a dish the diet rules out is no reason to pop up. */
export function countFavoritesThatFit(alerts: FavoriteAlert[]): number {
  return alerts.filter(({ sightings }) => sightings.some(({ verdict }) => verdict !== 'avoid')).length
}
