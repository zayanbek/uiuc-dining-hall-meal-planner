// Menus already opened are kept on this phone, so reopening one shows it at once while a fresh copy loads in the
// background. Storage can be unavailable or full, so every access is allowed to fail quietly.

import type { HallId, HallMeal, Meal } from '../shared/menuTypes.ts'

const STORAGE_KEY = 'savedMenus'
/** About 40 KB each; 36 covers every hall's three meals for today and the next two days. */
const MAX_SAVED_MENUS = 36
/** How many dish names a change note lists before "and N more". */
const NAMES_LISTED = 3

type SavedMenus = Record<string, HallMeal>

const keyFor = (hall: HallId, date: string, meal: Meal) => `${hall} ${date} ${meal}`

function isHallMeal(value: unknown): value is HallMeal {
  if (typeof value !== 'object' || value === null) return false
  const meal = value as Record<string, unknown>
  return (
    typeof meal.hall === 'string' &&
    typeof meal.date === 'string' &&
    typeof meal.meal === 'string' &&
    Array.isArray(meal.stations) &&
    meal.stations.every(
      (station: unknown) =>
        typeof station === 'object' && station !== null && Array.isArray((station as { dishes?: unknown }).dishes),
    )
  )
}

/** The saved menus, dropping anything that isn't one (an older format, or a damaged entry). */
export function parseSavedMenus(saved: string | null): SavedMenus {
  try {
    const parsed: unknown = JSON.parse(saved ?? '{}')
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([, menu]) => isHallMeal(menu))) as SavedMenus
  } catch {
    return {}
  }
}

function readAll(): SavedMenus {
  try {
    return parseSavedMenus(localStorage.getItem(STORAGE_KEY))
  } catch {
    return {}
  }
}

export function loadSavedMenu(hall: HallId, date: string, meal: Meal): HallMeal | null {
  return readAll()[keyFor(hall, date, meal)] ?? null
}

/**
 * Adds a menu to the saved ones, dropping days before `today` and, past the limit, the earliest days first.
 * Pure, so tests can check what is kept.
 */
export function withMenu(saved: SavedMenus, hallMeal: HallMeal, today: string): SavedMenus {
  const kept = Object.entries({ ...saved, [keyFor(hallMeal.hall, hallMeal.date, hallMeal.meal)]: hallMeal })
    .filter(([, menu]) => menu.date >= today)
    .sort(([, a], [, b]) => b.date.localeCompare(a.date))
    .slice(0, MAX_SAVED_MENUS)
  return Object.fromEntries(kept)
}

export function saveMenu(hallMeal: HallMeal, today: string): void {
  const all = withMenu(readAll(), hallMeal, today)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // Storage is full or blocked: keep just this menu if there's room for it, or nothing.
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(withMenu({}, hallMeal, today)))
    } catch {
      // Not saving only means this menu loads again next time.
    }
  }
}

export interface MenuChanges {
  added: string[]
  removed: string[]
}

const dishNames = (hallMeal: HallMeal) =>
  new Set(hallMeal.stations.flatMap((station) => station.dishes.map((dish) => dish.name)))

/** What differs between the saved menu and the fresh one; null when they are exactly the same. */
export function menuChanges(saved: HallMeal, fresh: HallMeal): MenuChanges | null {
  if (JSON.stringify(saved) === JSON.stringify(fresh)) return null
  const before = dishNames(saved)
  const after = dishNames(fresh)
  return {
    added: [...after].filter((name) => !before.has(name)),
    removed: [...before].filter((name) => !after.has(name)),
  }
}

function listNames(names: string[]): string {
  const listed = names.slice(0, NAMES_LISTED).join(', ')
  const more = names.length - NAMES_LISTED
  return more > 0 ? `${listed}, and ${more} more` : listed
}

/** "Added Fresh Pineapple. Removed Beef Chili.", or a general note when only stations or dish details changed. */
export function menuChangeNote(changes: MenuChanges): string {
  const parts = [
    changes.added.length > 0 ? `Added ${listNames(changes.added)}.` : '',
    changes.removed.length > 0 ? `Removed ${listNames(changes.removed)}.` : '',
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' ') : 'Some dishes moved stations or had their details changed.'
}
