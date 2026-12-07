// The order of dishes inside a station on the full menu.

import type { MenuItem, Verdict } from '../shared/menuTypes.ts'
import type { RatingSummary, RatingSummaries } from '../shared/ratingTypes.ts'

const VERDICT_ORDER: Record<Verdict, number> = { ok: 0, check: 1, avoid: 2 }

// Every dish counts as if it also had two 3★ ratings, so one person's 5★ can't beat many people's 4.6★, and an
// unrated dish sits in the middle: above dishes several people rated badly.
const NEUTRAL_STARS = 3
const NEUTRAL_RATINGS = 2

/** How well rated a dish is, from 1 to 5, trusting the average more the more people rated it. */
export function ratingScore(summary: RatingSummary | undefined): number {
  const count = summary?.count ?? 0
  const total = (summary?.average ?? 0) * count
  return (total + NEUTRAL_STARS * NEUTRAL_RATINGS) / (count + NEUTRAL_RATINGS)
}

/**
 * Favorites first, then dishes that fit, then ones to check, then ones to avoid (favorites the diet rules out stay
 * down there too). Within each group, the best rated first when `byRating`; otherwise the menu's own order.
 */
export function sortStationDishes(
  items: MenuItem[],
  favorites: Set<string>,
  summaries: RatingSummaries,
  byRating: boolean,
): MenuItem[] {
  const group = (item: MenuItem) =>
    item.verdict !== 'avoid' && favorites.has(item.name) ? -1 : VERDICT_ORDER[item.verdict]
  const score = (item: MenuItem) => (byRating ? ratingScore(summaries[item.name]) : 0)
  return [...items].sort((a, b) => group(a) - group(b) || score(b) - score(a))
}
