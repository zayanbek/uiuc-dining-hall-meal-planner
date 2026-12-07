// Dish ratings, shared by the page and the /api/ratings endpoint.
// Ratings are kept by dish name, like favorites, so a dish's rating follows it to any hall and day.

export const MIN_STARS = 1
export const MAX_STARS = 5

/** Everyone's ratings of one dish. */
export interface RatingSummary {
  average: number
  count: number
}

/** Rating summaries by dish name, for every dish anyone has rated. */
export type RatingSummaries = Record<string, RatingSummary>

/** What the page sends to rate a dish; one rating per device per dish. */
export interface RatingRequest {
  dish: string
  stars: number
  deviceId: string
}

export const MAX_DISH_NAME_LENGTH = 200

export function isValidStars(stars: unknown): stars is number {
  return typeof stars === 'number' && Number.isInteger(stars) && stars >= MIN_STARS && stars <= MAX_STARS
}
