interface FavoriteButtonProps {
  dishName: string
  isFavorite: boolean
  onToggle: () => void
}

/** The star that adds a dish to, or removes it from, the viewer's favorites. */
export default function FavoriteButton({ dishName, isFavorite, onToggle }: FavoriteButtonProps) {
  return (
    <button
      type="button"
      className={`favorite-button${isFavorite ? ' is-favorite' : ''}`}
      aria-pressed={isFavorite}
      aria-label={isFavorite ? `Remove ${dishName} from favorites` : `Add ${dishName} to favorites`}
      onClick={onToggle}
    >
      {isFavorite ? '★' : '☆'}
    </button>
  )
}
