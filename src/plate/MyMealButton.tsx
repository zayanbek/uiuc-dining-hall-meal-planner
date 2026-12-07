interface MyMealButtonProps {
  dishName: string
  inMyMeal: boolean
  onToggle: () => void
}

/** Adds a dish to the viewer's own meal (＋), or, once added, removes it again (a red ✕). */
export default function MyMealButton({ dishName, inMyMeal, onToggle }: MyMealButtonProps) {
  return (
    <button
      type="button"
      className={`my-meal-button${inMyMeal ? ' in-my-meal' : ''}`}
      aria-pressed={inMyMeal}
      aria-label={inMyMeal ? `Remove ${dishName} from my meal` : `Add ${dishName} to my meal`}
      onClick={onToggle}
    >
      {inMyMeal ? '✕' : '＋'}
    </button>
  )
}
