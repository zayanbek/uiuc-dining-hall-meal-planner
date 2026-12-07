import type { DietProfile } from '../shared/dietCheck.ts'

interface AllergyChipsProps {
  profile: DietProfile
  onChange: (changes: Partial<DietProfile>) => void
}

/** The No gluten / No milk switches on the welcome card; afterwards they're in Settings → Diet. */
export default function AllergyChips({ profile, onChange }: AllergyChipsProps) {
  return (
    <div className="allergy-chips" role="group" aria-label="Also avoid">
      <button
        type="button"
        className="chip"
        aria-pressed={profile.glutenFree}
        onClick={() => onChange({ glutenFree: !profile.glutenFree })}
      >
        {profile.glutenFree ? '✓ ' : '+ '}No gluten
      </button>
      <button
        type="button"
        className="chip"
        aria-pressed={profile.lactoseIntolerant}
        onClick={() => onChange({ lactoseIntolerant: !profile.lactoseIntolerant })}
      >
        {profile.lactoseIntolerant ? '✓ ' : '+ '}No milk
      </button>
    </div>
  )
}
