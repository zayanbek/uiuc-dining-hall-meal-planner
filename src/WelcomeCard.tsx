import { useState } from 'react'
import { DIETS, findDiet, type DietId, type DietProfile } from '../shared/dietCheck.ts'
import AllergyChips from './AllergyChips.tsx'

interface WelcomeCardProps {
  onStart: (profile: DietProfile) => void
}

/**
 * Shown to a first-time visitor at the top of Plan: what the app does, and which diet and allergies to check the
 * menu against, since every OK / Check / Avoid depends on them and the default is the author's own diet. Nothing
 * is saved until Start, so a mis-tap on a diet can be changed before it counts.
 */
export default function WelcomeCard({ onStart }: WelcomeCardProps) {
  const [diet, setDiet] = useState<DietId | null>(null)
  const [allergies, setAllergies] = useState({ glutenFree: false, lactoseIntolerant: false })
  const dietLabel = findDiet(diet)?.label
  const picked = [dietLabel, allergies.glutenFree && 'No gluten', allergies.lactoseIntolerant && 'No milk']
    .filter(Boolean)
    .join(' · ')

  return (
    <section className="welcome-card" aria-label="Welcome">
      <h2 className="section-title">👋 Welcome</h2>
      <p className="welcome-intro">
        See which dishes at UIUC's dining halls fit your diet, and build a balanced plate from them.
      </p>
      <h3 className="welcome-question">What do you eat?</h3>
      <div className="swap-list">
        {DIETS.map((option) => (
          <button
            key={option.id}
            type="button"
            className="swap-choice"
            aria-pressed={option.id === diet}
            onClick={() => setDiet(option.id)}
          >
            <span className="dish-name">
              {option.id === diet && '✓ '}
              {option.label}
            </span>
            <span className="dish-detail">{option.description}</span>
          </button>
        ))}
      </div>
      <h3 className="welcome-question">Any allergies?</h3>
      <AllergyChips
        profile={{ diet: diet ?? 'halal', ...allergies }}
        onChange={(changes) => setAllergies((current) => ({ ...current, ...changes }))}
      />
      <button
        type="button"
        className="choice-button stacked-button welcome-start"
        disabled={diet === null}
        onClick={() => diet !== null && onStart({ diet, ...allergies })}
      >
        {dietLabel ? `Start with ${picked} →` : 'Pick a diet to start'}
      </button>
      <p className="plate-hint">
        You can change these anytime in ⚙️ Settings → Diet, where you can also see what your diet checks and make it
        your own.
      </p>
    </section>
  )
}
