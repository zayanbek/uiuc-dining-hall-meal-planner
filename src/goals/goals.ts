// Personal daily targets, either worked out from height, weight, age, activity, and goal, or typed in by a viewer
// who already knows their numbers. Calories use the Mifflin–St Jeor equation; protein is grams per kilogram of
// body weight. These are general estimates, not medical advice.

export type Sex = 'male' | 'female' | 'unspecified'
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive'
export type Goal = 'maintain' | 'build' | 'lose'
export type Units = 'imperial' | 'metric'

/** Body stats the targets are worked out from. Saved before typed targets existed, so `kind` may be missing. */
export interface BodyStats {
  kind?: 'worked out'
  units: Units
  heightCm: number
  weightKg: number
  age: number
  sex: Sex
  activity: Activity
  goal: Goal
}

/** Targets the viewer typed in themselves, for example a coach's or dietitian's numbers. Calories are optional. */
export interface TypedTargets {
  kind: 'typed'
  dailyProteinGrams: number
  dailyCalories: number | null
}

export type Goals = BodyStats | TypedTargets

export interface Targets {
  /** Null when the viewer typed only a protein target. */
  dailyCalories: number | null
  dailyProteinGrams: number
  /** A third of the day's protein, for one plate. */
  perMealProteinGrams: number
}

export const ACTIVITIES: { id: Activity; label: string; description: string; multiplier: number }[] = [
  { id: 'sedentary', label: 'Mostly sitting', description: 'Little or no exercise', multiplier: 1.2 },
  {
    id: 'light',
    label: 'Lightly active',
    description: 'Walking to class, exercise 1–3 days a week',
    multiplier: 1.375,
  },
  { id: 'moderate', label: 'Moderately active', description: 'Exercise 3–5 days a week', multiplier: 1.55 },
  { id: 'active', label: 'Very active', description: 'Hard exercise 6–7 days a week', multiplier: 1.725 },
  { id: 'veryActive', label: 'Athlete', description: 'Training twice a day or a physical job', multiplier: 1.9 },
]

export const GOALS: { id: Goal; label: string; calorieChange: number; proteinPerKg: number }[] = [
  { id: 'maintain', label: 'Maintain', calorieChange: 0, proteinPerKg: 0.8 },
  { id: 'build', label: 'Build muscle', calorieChange: 300, proteinPerKg: 1.6 },
  // More protein while eating less helps keep muscle.
  { id: 'lose', label: 'Lose weight', calorieChange: -500, proteinPerKg: 1.2 },
]

/** A common safety floor: the app never suggests eating less than this. */
export const MINIMUM_DAILY_CALORIES = 1200

// The equation's last term differs by sex; "prefer not to say" uses the average of the two.
const SEX_ADJUSTMENT: Record<Sex, number> = { male: 5, female: -161, unspecified: -78 }

export const LIMITS = {
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 250 },
  age: { min: 13, max: 100 },
  // Typed targets: calories keep the same safety floor as worked-out ones.
  dailyProteinGrams: { min: 10, max: 400 },
  dailyCalories: { min: MINIMUM_DAILY_CALORIES, max: 6000 },
} as const

export function caloriesBurnedAtRest({ weightKg, heightCm, age, sex }: BodyStats): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + SEX_ADJUSTMENT[sex]
}

const perMeal = (dailyProteinGrams: number) => Math.round(dailyProteinGrams / 3)

export function targetsFor(goals: Goals): Targets {
  if (goals.kind === 'typed') {
    const { dailyCalories, dailyProteinGrams } = goals
    return { dailyCalories, dailyProteinGrams, perMealProteinGrams: perMeal(dailyProteinGrams) }
  }
  const activity = ACTIVITIES.find((option) => option.id === goals.activity) ?? ACTIVITIES[0]
  const goal = GOALS.find((option) => option.id === goals.goal) ?? GOALS[0]
  const calories = caloriesBurnedAtRest(goals) * activity.multiplier + goal.calorieChange
  const dailyProteinGrams = Math.round(goals.weightKg * goal.proteinPerKg)
  return {
    dailyCalories: Math.max(MINIMUM_DAILY_CALORIES, Math.round(calories / 10) * 10),
    dailyProteinGrams,
    perMealProteinGrams: perMeal(dailyProteinGrams),
  }
}

// Unit conversions, so the form can show pounds and feet while the math uses kilograms and centimeters.
const KG_PER_POUND = 0.45359237
const CM_PER_INCH = 2.54

export const poundsToKg = (pounds: number) => pounds * KG_PER_POUND
export const kgToPounds = (kg: number) => kg / KG_PER_POUND
export const feetInchesToCm = (feet: number, inches: number) => (feet * 12 + inches) * CM_PER_INCH

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH)
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 }
}

const inRange = (value: unknown, { min, max }: { min: number; max: number }): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max

/** Saved goals, or null when nothing complete and sensible was saved. */
export function parseGoals(saved: string | null): Goals | null {
  try {
    const parsed: unknown = JSON.parse(saved ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) return null
    const goals = parsed as Record<string, unknown>
    if (goals.kind === 'typed') {
      const typedValid =
        inRange(goals.dailyProteinGrams, LIMITS.dailyProteinGrams) &&
        (goals.dailyCalories === null || inRange(goals.dailyCalories, LIMITS.dailyCalories))
      return typedValid ? (goals as unknown as TypedTargets) : null
    }
    const valid =
      (goals.units === 'imperial' || goals.units === 'metric') &&
      inRange(goals.heightCm, LIMITS.heightCm) &&
      inRange(goals.weightKg, LIMITS.weightKg) &&
      inRange(goals.age, LIMITS.age) &&
      (goals.sex === 'male' || goals.sex === 'female' || goals.sex === 'unspecified') &&
      ACTIVITIES.some((option) => option.id === goals.activity) &&
      GOALS.some((option) => option.id === goals.goal)
    return valid ? (goals as unknown as BodyStats) : null
  } catch {
    return null
  }
}

const STORAGE_KEY = 'personalGoals'

export function loadGoals(): Goals | null {
  try {
    return parseGoals(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

export function saveGoals(goals: Goals | null): void {
  try {
    if (goals) localStorage.setItem(STORAGE_KEY, JSON.stringify(goals))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Not remembering is fine for this visit.
  }
}
