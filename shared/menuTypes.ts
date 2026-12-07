// Data shapes shared by the server (which builds them) and the page (which shows them).

export const MEALS = ['Breakfast', 'Lunch', 'Dinner'] as const
export type Meal = (typeof MEALS)[number]

/** The residence dining halls, with each one's number on EatSmart. Cafés and markets are left out on purpose. */
export const DINING_HALLS = [
  { id: 'isr', shortName: 'ISR', name: 'Illinois Street Dining Center', eatSmartOid: 11 },
  { id: 'ike', shortName: 'Ike', name: 'Ikenberry Dining Center', eatSmartOid: 1 },
  { id: 'par', shortName: 'PAR', name: 'Pennsylvania Avenue Dining Hall', eatSmartOid: 22 },
  { id: 'lar', shortName: 'LAR', name: 'Lincoln Avenue Dining Hall', eatSmartOid: 29 },
] as const
export type DiningHall = (typeof DINING_HALLS)[number]
export type HallId = DiningHall['id']

export function findHall(id: string | null): DiningHall | undefined {
  return DINING_HALLS.find((hall) => hall.id === id)
}

export type Verdict = 'ok' | 'avoid' | 'check'

export interface Nutrition {
  servingSize: string
  calories: number | null
  proteinGrams: number | null
  carbsGrams: number | null
  fatGrams: number | null
  fiberGrams: number | null
  /** Missing from menus saved before sodium was read. */
  sodiumMg?: number | null
  /** Missing from menus saved before sugar was read. */
  sugarGrams?: number | null
}

/** A dish as the server sends it: EatSmart's facts, with no verdict (that depends on the viewer's diet). */
export interface Dish {
  name: string
  category: string
  traits: string[]
  nutrition: Nutrition | null
  ingredients: string | null
}

export interface StationDishes {
  stationName: string
  dishes: Dish[]
}

/** What /api/menu returns: one meal at one hall, before any diet is applied. */
export interface HallMeal {
  hall: HallId
  date: string
  meal: Meal
  stations: StationDishes[]
}

/** A dish checked against the viewer's diet. */
export interface MenuItem extends Dish {
  verdict: Verdict
  reasons: string[]
}

export interface StationMenu {
  stationName: string
  items: MenuItem[]
}

/** A meal with every dish checked against the viewer's diet. */
export interface MealMenu {
  hall: HallId
  date: string
  meal: Meal
  stations: StationMenu[]
}
