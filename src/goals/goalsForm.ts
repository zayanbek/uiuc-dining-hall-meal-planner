// Turns what was typed into the Goals form into Goals, with a message for each field that is not right yet.

import {
  cmToFeetInches,
  feetInchesToCm,
  kgToPounds,
  LIMITS,
  poundsToKg,
  targetsFor,
  type Activity,
  type BodyStats,
  type Goal,
  type Goals,
  type Sex,
  type TypedTargets,
  type Units,
} from './goals.ts'

/** The form keeps exactly what was typed, so a half-typed number is not thrown away. */
export interface GoalsForm {
  units: Units
  feet: string
  inches: string
  heightCm: string
  pounds: string
  weightKg: string
  age: string
  sex: Sex
  activity: Activity
  goal: Goal
}

export type FormErrors = Partial<Record<'height' | 'weight' | 'age', string>>

export const EMPTY_FORM: GoalsForm = {
  units: 'imperial',
  feet: '',
  inches: '',
  heightCm: '',
  pounds: '',
  weightKg: '',
  age: '',
  sex: 'unspecified',
  activity: 'light',
  goal: 'maintain',
}

export function formFromGoals(goals: Goals | null): GoalsForm {
  if (!goals || goals.kind === 'typed') return EMPTY_FORM
  const { feet, inches } = cmToFeetInches(goals.heightCm)
  return {
    units: goals.units,
    feet: String(feet),
    inches: String(inches),
    heightCm: String(Math.round(goals.heightCm)),
    pounds: String(Math.round(kgToPounds(goals.weightKg))),
    weightKg: String(Math.round(goals.weightKg)),
    age: String(goals.age),
    sex: goals.sex,
    activity: goals.activity,
    goal: goals.goal,
  }
}

/** A number from a text box, or null if it is empty or not a number. */
function numberFrom(text: string): number | null {
  if (text.trim() === '') return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

const between = (value: number | null, { min, max }: { min: number; max: number }) =>
  value !== null && value >= min && value <= max

export function goalsFromForm(form: GoalsForm): { goals: BodyStats | null; errors: FormErrors } {
  const errors: FormErrors = {}
  const imperial = form.units === 'imperial'

  const feet = numberFrom(form.feet)
  const inches = numberFrom(form.inches) ?? 0
  const heightCm = imperial ? (feet === null ? null : feetInchesToCm(feet, inches)) : numberFrom(form.heightCm)
  if (!between(heightCm, LIMITS.heightCm) || (imperial && (inches < 0 || inches >= 12))) {
    errors.height = imperial
      ? 'Enter your height in feet and inches, like 5 ft 10 in (inches 0–11).'
      : `Height must be between ${LIMITS.heightCm.min} and ${LIMITS.heightCm.max} cm.`
  }

  const typedWeight = numberFrom(imperial ? form.pounds : form.weightKg)
  const weightKg = typedWeight === null ? null : imperial ? poundsToKg(typedWeight) : typedWeight
  if (!between(weightKg, LIMITS.weightKg)) {
    const { min, max } = LIMITS.weightKg
    errors.weight = imperial
      ? `Weight must be between ${Math.ceil(kgToPounds(min))} and ${Math.floor(kgToPounds(max))} lb.`
      : `Weight must be between ${min} and ${max} kg.`
  }

  const age = numberFrom(form.age)
  if (!between(age, LIMITS.age) || (age !== null && !Number.isInteger(age))) {
    errors.age = `Age must be a whole number from ${LIMITS.age.min} to ${LIMITS.age.max}.`
  }

  if (Object.keys(errors).length > 0 || heightCm === null || weightKg === null || age === null) {
    return { goals: null, errors }
  }
  return {
    goals: { units: form.units, heightCm, weightKg, age, sex: form.sex, activity: form.activity, goal: form.goal },
    errors,
  }
}

/** The "I know my numbers" boxes, kept exactly as typed. */
export interface TypedForm {
  protein: string
  calories: string
}

export type TypedFormErrors = Partial<Record<'protein' | 'calories', string>>

export function typedFormFromGoals(goals: Goals | null): TypedForm {
  if (goals?.kind !== 'typed') return { protein: '', calories: '' }
  return { protein: String(goals.dailyProteinGrams), calories: goals.dailyCalories?.toString() ?? '' }
}

/**
 * The "I know my numbers" boxes after a switch from "Work them out for me": when both are empty, they start from the
 * worked-out targets, so only what differs needs typing. Anything already typed there is kept.
 */
export function typedFormAfterSwitch(current: TypedForm, workedOut: BodyStats | null): TypedForm {
  const nothingTyped = current.protein.trim() === '' && current.calories.trim() === ''
  if (!nothingTyped || !workedOut) return current
  const { dailyProteinGrams, dailyCalories } = targetsFor(workedOut)
  return { protein: String(dailyProteinGrams), calories: dailyCalories?.toString() ?? '' }
}

/**
 * Typed targets, or a message for each box that is not right yet. Commas are fine, as in "2,200". Calories may be
 * left empty, for someone who only tracks protein.
 */
export function typedTargetsFromForm(form: TypedForm): { goals: TypedTargets | null; errors: TypedFormErrors } {
  const errors: TypedFormErrors = {}
  const protein = numberFrom(form.protein.replaceAll(',', ''))
  const caloriesLeftEmpty = form.calories.trim() === ''
  const calories = caloriesLeftEmpty ? null : numberFrom(form.calories.replaceAll(',', ''))
  const proteinLimits = LIMITS.dailyProteinGrams
  const calorieLimits = LIMITS.dailyCalories
  if (!between(protein, proteinLimits)) {
    errors.protein = `Protein must be between ${proteinLimits.min} and ${proteinLimits.max} g a day.`
  }
  if (!caloriesLeftEmpty && !between(calories, calorieLimits)) {
    errors.calories =
      calories !== null && calories < calorieLimits.min
        ? `Calories must be at least ${calorieLimits.min.toLocaleString()}, a common safe minimum.`
        : `Calories must be between ${calorieLimits.min.toLocaleString()} and ${calorieLimits.max.toLocaleString()} a day.`
  }
  if (Object.keys(errors).length > 0 || protein === null) return { goals: null, errors }
  return {
    goals: {
      kind: 'typed',
      dailyProteinGrams: Math.round(protein),
      dailyCalories: calories === null ? null : Math.round(calories),
    },
    errors,
  }
}
