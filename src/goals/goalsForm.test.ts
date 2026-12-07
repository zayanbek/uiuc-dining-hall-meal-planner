import { describe, expect, it } from 'vitest'
import { targetsFor } from './goals.ts'
import {
  EMPTY_FORM,
  formFromGoals,
  goalsFromForm,
  typedFormAfterSwitch,
  typedFormFromGoals,
  typedTargetsFromForm,
  type GoalsForm,
} from './goalsForm.ts'

const typed: GoalsForm = { ...EMPTY_FORM, feet: '5', inches: '11', pounds: '176', age: '20', sex: 'male' }

describe('goalsFromForm', () => {
  it('turns pounds and feet into kilograms and centimeters', () => {
    const { goals, errors } = goalsFromForm(typed)
    expect(errors).toEqual({})
    expect(goals?.heightCm).toBeCloseTo(180.34, 2)
    expect(goals?.weightKg).toBeCloseTo(79.83, 2)
    expect(goals?.age).toBe(20)
  })

  it('reads metric boxes when metric is chosen', () => {
    const { goals } = goalsFromForm({ ...typed, units: 'metric', heightCm: '180', weightKg: '80' })
    expect(goals).toMatchObject({ heightCm: 180, weightKg: 80 })
  })

  it('explains each field that is empty or out of range', () => {
    const { goals, errors } = goalsFromForm({ ...EMPTY_FORM, feet: '5', inches: '14', pounds: '20', age: '7' })
    expect(goals).toBeNull()
    expect(errors.height).toContain('inches 0–11')
    expect(errors.weight).toBe('Weight must be between 67 and 551 lb.')
    expect(errors.age).toBe('Age must be a whole number from 13 to 100.')
    expect(goalsFromForm(EMPTY_FORM).errors).toHaveProperty('height')
  })

  it('fills the form back in from saved goals', () => {
    const saved = goalsFromForm(typed).goals
    expect(formFromGoals(saved)).toMatchObject({ feet: '5', inches: '11', pounds: '176', age: '20' })
  })
})

describe('typedTargetsFromForm', () => {
  it('takes the numbers someone already knows, commas and all', () => {
    expect(typedTargetsFromForm({ protein: '100', calories: '2,200' })).toEqual({
      goals: { kind: 'typed', dailyProteinGrams: 100, dailyCalories: 2200 },
      errors: {},
    })
  })

  it('saves protein alone when calories are left empty', () => {
    expect(typedTargetsFromForm({ protein: '140', calories: '  ' })).toEqual({
      goals: { kind: 'typed', dailyProteinGrams: 140, dailyCalories: null },
      errors: {},
    })
    expect(typedFormFromGoals({ kind: 'typed', dailyProteinGrams: 140, dailyCalories: null })).toEqual({
      protein: '140',
      calories: '',
    })
  })

  it('explains what is wrong with an empty, tiny, or huge number', () => {
    const { goals, errors } = typedTargetsFromForm({ protein: '', calories: '800' })
    expect(goals).toBeNull()
    expect(errors.protein).toMatch(/between 10 and 400 g/)
    expect(errors.calories).toMatch(/at least 1,200/)
    expect(typedTargetsFromForm({ protein: '100', calories: '20000' }).errors.calories).toMatch(/between/)
  })

  it('fills the boxes back in from saved typed targets, and leaves them empty for worked-out ones', () => {
    expect(typedFormFromGoals({ kind: 'typed', dailyProteinGrams: 100, dailyCalories: 2200 })).toEqual({
      protein: '100',
      calories: '2200',
    })
    expect(typedFormFromGoals(null)).toEqual({ protein: '', calories: '' })
  })
})

describe('typedFormAfterSwitch', () => {
  const workedOut = goalsFromForm(typed).goals

  it('starts empty boxes from the worked-out targets', () => {
    if (!workedOut) throw new Error('the sample form should give worked-out goals')
    const { dailyProteinGrams, dailyCalories } = targetsFor(workedOut)
    expect(typedFormAfterSwitch({ protein: '', calories: '' }, workedOut)).toEqual({
      protein: String(dailyProteinGrams),
      calories: String(dailyCalories),
    })
  })

  it('keeps numbers already typed, even protein alone', () => {
    expect(typedFormAfterSwitch({ protein: '140', calories: '' }, workedOut)).toEqual({ protein: '140', calories: '' })
  })

  it('stays empty when the worked-out form is not filled in yet', () => {
    expect(typedFormAfterSwitch({ protein: '', calories: '' }, null)).toEqual({ protein: '', calories: '' })
  })
})
