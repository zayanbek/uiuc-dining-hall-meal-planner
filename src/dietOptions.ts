// The Diet selector's choices: saved plans first, then the listed diets.

import { DIETS, activePlan, dietLabel, type DietId, type DietProfile } from '../shared/dietCheck.ts'
import type { PickerOption } from './TopBarPicker.tsx'

const PLAN_PREFIX = 'plan:'

/** The selector's id for a saved plan; listed diets use their own ids. */
export function planOptionId(planId: string): string {
  return `${PLAN_PREFIX}${planId}`
}

/** The saved plan an option id stands for, or null for a listed diet. */
export function planIdFromOption(id: string): string | null {
  return id.startsWith(PLAN_PREFIX) ? id.slice(PLAN_PREFIX.length) : null
}

export function dietOptions(profile: DietProfile): PickerOption<string>[] {
  const plans = (profile.plans ?? []).map((plan) => ({
    id: planOptionId(plan.id),
    label: `📋 ${plan.name}`,
    detail: 'Your saved plan',
  }))
  // A personalized diet that isn't saved as a plan shows as "Halal (yours)" in place of Build your own.
  const personalized = profile.diet === 'custom' && profile.customBasedOn && !activePlan(profile)
  const listed = DIETS.map((diet) =>
    diet.id === 'custom' && personalized
      ? { id: diet.id, label: dietLabel(profile), detail: 'Your version, changed in ⚙️ Settings' }
      : { id: diet.id, label: diet.label, detail: diet.description },
  )
  return [...plans, ...listed]
}

/** Which option is picked: the saved plan in use, or the diet. */
export function dietOptionValue(profile: DietProfile): string {
  const plan = activePlan(profile)
  return plan ? planOptionId(plan.id) : (profile.diet satisfies DietId)
}
