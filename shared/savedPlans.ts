// Saved diet plans ("Plan A", "Plan B"): named copies of builder rules the viewer can switch between from the top bar.

import { NO_CUSTOM_RULES, parseCustomRules, type CustomRules } from './customRules.ts'
import { findDiet, type DietProfile, type PresetDietId, type SavedPlan } from './dietCheck.ts'

export const MAX_PLAN_NAME_LENGTH = 30

/** The next free "Plan A", "Plan B", …, to fill the name box with. */
export function nextPlanName(plans: readonly SavedPlan[]): string {
  const taken = new Set(plans.map((plan) => plan.name.toLowerCase()))
  for (let code = 'A'.charCodeAt(0); code <= 'Z'.charCodeAt(0); code++) {
    const name = `Plan ${String.fromCharCode(code)}`
    if (!taken.has(name.toLowerCase())) return name
  }
  return `Plan ${plans.length + 1}`
}

/** What's wrong with a typed plan name, or null when it can be saved. `ownId` is the plan being renamed, if any. */
export function planNameError(typed: string, plans: readonly SavedPlan[], ownId?: string): string | null {
  const name = typed.trim()
  if (name === '') return 'Give the plan a name'
  if (name.length > MAX_PLAN_NAME_LENGTH) return `Keep the name to ${MAX_PLAN_NAME_LENGTH} characters or fewer`
  const clash = plans.find((plan) => plan.id !== ownId && plan.name.toLowerCase() === name.toLowerCase())
  return clash ? `You already have a plan called ${clash.name}` : null
}

/** The changes for switching to a saved plan: its rules become the ones the menu is checked against. */
export function switchToPlan(plan: SavedPlan): Partial<DietProfile> {
  return { diet: 'custom', custom: plan.rules, customBasedOn: plan.basedOn, planId: plan.id }
}

/**
 * The changes for saving rules as a plan, then using it: a new plan when `id` is missing, otherwise that plan
 * updated (and renamed, if the name changed).
 */
export function savePlan(
  profile: DietProfile,
  saved: { id?: string; name: string; rules: CustomRules; basedOn?: PresetDietId },
  newId: () => string,
): Partial<DietProfile> {
  const plans = profile.plans ?? []
  const plan: SavedPlan = {
    id: saved.id ?? newId(),
    name: saved.name.trim(),
    rules: saved.rules,
    ...(saved.basedOn && { basedOn: saved.basedOn }),
  }
  const exists = plans.some((other) => other.id === plan.id)
  const updated = exists ? plans.map((other) => (other.id === plan.id ? plan : other)) : [...plans, plan]
  return { plans: updated, ...switchToPlan(plan) }
}

/** The changes for deleting a plan; if it was in use, the menu goes back to Build your own with its rules. */
export function deletePlan(profile: DietProfile, id: string): Partial<DietProfile> {
  const plans = (profile.plans ?? []).filter((plan) => plan.id !== id)
  if (profile.planId !== id) return { plans }
  return { plans, planId: undefined }
}

/**
 * The profile after Clear my data: saved plans, personalized rules, and Build your own rules are erased. A plan or a
 * personalized diet goes back to the listed diet it started from; one with no starting diet goes to No restrictions,
 * since its rules are gone. Gluten and milk stay, like the diet.
 */
export function withoutSavedDiets(profile: DietProfile): DietProfile {
  const diet = profile.diet === 'custom' ? (profile.customBasedOn ?? 'none') : profile.diet
  return { diet, glutenFree: profile.glutenFree, lactoseIntolerant: profile.lactoseIntolerant }
}

/** Saved plans read back from storage; anything malformed is dropped rather than trusted. */
export function parseSavedPlans(saved: unknown): SavedPlan[] {
  if (!Array.isArray(saved)) return []
  const plans: SavedPlan[] = []
  for (const item of saved) {
    if (typeof item !== 'object' || item === null) continue
    const { id, name, rules, basedOn } = item as Record<string, unknown>
    if (typeof id !== 'string' || id === '' || typeof name !== 'string') continue
    if (planNameError(name, plans) !== null) continue
    const base = findDiet(typeof basedOn === 'string' ? basedOn : null)?.id
    plans.push({
      id,
      name: name.trim(),
      rules: rules === undefined ? NO_CUSTOM_RULES : parseCustomRules(rules),
      ...(base !== undefined && base !== 'custom' && { basedOn: base }),
    })
  }
  return plans
}
