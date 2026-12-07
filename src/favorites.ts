// Favorite dishes, remembered on this device by dish name, so a favorite is recognized
// at any hall and on any day it is served.

const STORAGE_KEY = 'favoriteDishes'

/** The saved favorites, ignoring anything that is not a list of names. */
export function parseFavorites(saved: string | null): Set<string> {
  try {
    const parsed: unknown = JSON.parse(saved ?? '[]')
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((name): name is string => typeof name === 'string' && name.trim() !== ''))
  } catch {
    return new Set()
  }
}

export function loadFavorites(): Set<string> {
  try {
    return parseFavorites(localStorage.getItem(STORAGE_KEY))
  } catch {
    return new Set()
  }
}

export function saveFavorites(favorites: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites].sort()))
  } catch {
    // Not remembering is fine; the stars still work for this visit.
  }
}

/** A copy of the favorites with this dish added, or removed if it was already there. */
export function toggledFavorite(favorites: Set<string>, dishName: string): Set<string> {
  const next = new Set(favorites)
  if (next.has(dishName)) next.delete(dishName)
  else next.add(dishName)
  return next
}
