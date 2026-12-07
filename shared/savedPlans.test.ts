import { describe, expect, it } from 'vitest'
import { NO_CUSTOM_RULES } from './customRules.ts'
import { DEFAULT_PROFILE, DIET_PRESETS, dietLabel, dietLine, switchDiet, type DietProfile } from './dietCheck.ts'
import {
  deletePlan,
  nextPlanName,
  parseSavedPlans,
  planNameError,
  savePlan,
  switchToPlan,
  withoutSavedDiets,
} from './savedPlans.ts'

const lowSalt = { ...DIET_PRESETS.halal, maxSodiumMg: 600 }
const noBeef = { ...NO_CUSTOM_RULES, avoidFoods: ['beef' as const] }
let counter = 0
const newId = () => `id${++counter}`

function withPlans(): DietProfile {
  const planA = savePlan(DEFAULT_PROFILE, { name: 'Plan A', rules: lowSalt, basedOn: 'halal' }, newId)
  const first = { ...DEFAULT_PROFILE, ...planA }
  return { ...first, ...savePlan(first, { name: 'Gym days', rules: noBeef }, newId) }
}

describe('Clear my data', () => {
  it('erases every plan and goes back to the base diet of the plan in use, keeping allergies', () => {
    const profile = withPlans()
    const onPlanA = { ...profile, ...switchToPlan(profile.plans![0]), glutenFree: true }
    expect(withoutSavedDiets(onPlanA)).toEqual({ diet: 'halal', glutenFree: true, lactoseIntolerant: false })
  })

  it('goes to No restrictions from a plan or Build your own with no base diet', () => {
    expect(withoutSavedDiets(withPlans()).diet).toBe('none')
  })

  it('erases personalized rules and keeps a listed diet as it is', () => {
    const personalized: DietProfile = { ...DEFAULT_PROFILE, diet: 'custom', custom: lowSalt, customBasedOn: 'vegan' }
    expect(withoutSavedDiets(personalized)).toEqual({ ...DEFAULT_PROFILE, diet: 'vegan' })
    const vegetarian: DietProfile = { ...withPlans(), diet: 'vegetarian' }
    expect(withoutSavedDiets(vegetarian)).toEqual({ ...DEFAULT_PROFILE, diet: 'vegetarian' })
  })
})

describe('saved plans', () => {
  it('saves a named plan and switches the menu to it', () => {
    const profile = withPlans()
    expect(profile.plans?.map((plan) => plan.name)).toEqual(['Plan A', 'Gym days'])
    expect(dietLabel(profile)).toBe('Gym days')
    expect(dietLine(profile)).toEqual({ name: 'Gym days', details: 'no beef' })
  })

  it('switches between plans, saying which listed diet a plan started from', () => {
    const profile = withPlans()
    const planA = { ...profile, ...switchToPlan(profile.plans![0]) }
    expect(dietLabel(planA)).toBe('Plan A')
    expect(planA.custom).toEqual(lowSalt)
    expect(dietLine(planA).details).toBe('Halal base · sodium ≤ 600 mg')
  })

  it('keeps plans when switching to a listed diet', () => {
    const profile = withPlans()
    const halal = { ...profile, ...switchDiet(profile, 'halal') }
    expect(dietLabel(halal)).toBe('Halal')
    expect(halal.plans).toHaveLength(2)
  })

  it('updates and renames a plan instead of adding another', () => {
    const profile = withPlans()
    const id = profile.plans![1].id
    const renamed = { ...profile, ...savePlan(profile, { id, name: 'Lean', rules: noBeef }, newId) }
    expect(renamed.plans?.map((plan) => plan.name)).toEqual(['Plan A', 'Lean'])
  })

  it('suggests the next free letter, and rejects empty, too long, or repeated names', () => {
    const plans = withPlans().plans!
    expect(nextPlanName(plans)).toBe('Plan B')
    expect(planNameError('  ', plans)).toBe('Give the plan a name')
    expect(planNameError('x'.repeat(31), plans)).not.toBeNull()
    expect(planNameError('plan a', plans)).toBe('You already have a plan called Plan A')
    expect(planNameError('Plan A', plans, plans[0].id)).toBeNull()
  })

  it('deletes a plan; deleting the one in use leaves its rules but no plan name', () => {
    const profile = withPlans()
    const afterDelete = { ...profile, ...deletePlan(profile, profile.planId!) }
    expect(afterDelete.plans?.map((plan) => plan.name)).toEqual(['Plan A'])
    expect(dietLabel(afterDelete)).toBe('Build your own')
  })

  it('drops malformed or repeated plans when reading them back', () => {
    const parsed = parseSavedPlans([
      { id: 'a', name: 'Plan A', rules: noBeef, basedOn: 'nope' },
      { id: 'b', name: 'plan a', rules: noBeef },
      { id: '', name: 'No id' },
      'junk',
    ])
    expect(parsed).toEqual([{ id: 'a', name: 'Plan A', rules: noBeef }])
  })
})
