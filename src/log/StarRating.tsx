import { MAX_STARS } from '../../shared/ratingTypes.ts'

interface StarRatingProps {
  dishName: string
  stars: number | undefined
  onRate: (stars: number) => void
}

/** Five tappable stars for rating a dish the viewer ate; tapping another star changes the rating. */
export default function StarRating({ dishName, stars, onRate }: StarRatingProps) {
  return (
    <span className="star-rating" role="group" aria-label={`Rate ${dishName}`}>
      {Array.from({ length: MAX_STARS }, (_, index) => {
        const value = index + 1
        const filled = stars !== undefined && value <= stars
        return (
          <button
            key={value}
            type="button"
            className={`star-button${filled ? ' is-filled' : ''}`}
            aria-pressed={stars === value}
            aria-label={`${value} star${value === 1 ? '' : 's'}`}
            onClick={() => onRate(value)}
          >
            {filled ? '★' : '☆'}
          </button>
        )
      })}
    </span>
  )
}
