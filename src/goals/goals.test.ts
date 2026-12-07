import { describe, expect, it } from 'vitest'
import { cmToFeetInches, feetInchesToCm, kgToPounds, parseGoals, poundsToKg, targetsFor, type Goals } from './goals.ts'

const student: Goals = {
  units: 'metric',
  heightCm: 180,
  weightKg: 80,
  age: 20,
  sex: 'male',
  activity: 'moderate',
  goal: 'maintain',
}

describe('targetsFor', () => {
  it('uses Mifflin–St Jeor with the activity multiplier, rounded to 10 calories', () => {
    // At rest: 10 × 80 + 6.25 × 180 − 5 × 20 + 5 = 1,830; moderately active × 1.55 = 2,836.5
    expect(targetsFor(student)).toEqual({ dailyCalories: 2840, dailyProteinGrams: 64, perMealProteinGrams: 21 })
  })

  it('adds calories and protein to build muscle', () => {
    expect(targetsFor({ ...student, goal: 'build' })).toEqual({
      dailyCalories: 3140,
      dailyProteinGrams: 128,
      perMealProteinGrams: 43,
    })
  })

  it('uses the average of the two formulas for "prefer not to say"', () => {
    // Worked-out targets always have calories; NaN would make the comparisons below fail if one were missing.
    const caloriesFor = (stats: Goals) => targetsFor(stats).dailyCalories ?? Number.NaN
    const male = caloriesFor({ ...student, activity: 'sedentary' })
    const female = caloriesFor({ ...student, activity: 'sedentary', sex: 'female' })
    const unspecified = caloriesFor({ ...student, activity: 'sedentary', sex: 'unspecified' })
    expect(unspecified).toBeGreaterThan(female)
    expect(unspecified).toBeLessThan(male)
  })

  it('never suggests fewer than 1,200 calories', () => {
    const small: Goals = { ...student, heightCm: 150, weightKg: 42, age: 40, sex: 'female', activity: 'sedentary' }
    expect(targetsFor({ ...small, goal: 'lose' }).dailyCalories).toBe(1200)
  })
})

describe('units', () => {
  it('converts pounds and feet to kilograms and centimeters and back', () => {
    expect(poundsToKg(176)).toBeCloseTo(79.83, 2)
    expect(kgToPounds(80)).toBeCloseTo(176.37, 2)
    expect(feetInchesToCm(5, 11)).toBeCloseTo(180.34, 2)
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 })
  })
})

describe('parseGoals', () => {
  it('reads back saved goals', () => {
    expect(parseGoals(JSON.stringify(student))).toEqual(student)
  })

  it('rejects missing, broken, or impossible goals', () => {
    expect(parseGoals(null)).toBeNull()
    expect(parseGoals('{oops')).toBeNull()
    expect(parseGoals(JSON.stringify({ ...student, weightKg: 900 }))).toBeNull()
    expect(parseGoals(JSON.stringify({ ...student, activity: 'couch' }))).toBeNull()
  })
})

describe('typed targets', () => {
  const typedTargets = { kind: 'typed', dailyProteinGrams: 100, dailyCalories: 2200 } as const

  it('uses the numbers as typed, with a third of the protein per plate', () => {
    expect(targetsFor(typedTargets)).toEqual({ dailyCalories: 2200, dailyProteinGrams: 100, perMealProteinGrams: 33 })
  })

  it('survives a reload, and a tampered or out-of-range save is ignored', () => {
    expect(parseGoals(JSON.stringify(typedTargets))).toEqual(typedTargets)
    expect(parseGoals(JSON.stringify({ ...typedTargets, dailyCalories: 500 }))).toBeNull()
    expect(parseGoals(JSON.stringify({ kind: 'typed', dailyProteinGrams: '100' }))).toBeNull()
  })

  it('works with protein alone: no calorie target, a third of the protein per plate', () => {
    const proteinOnly = { kind: 'typed', dailyProteinGrams: 140, dailyCalories: null } as const
    expect(targetsFor(proteinOnly)).toEqual({ dailyCalories: null, dailyProteinGrams: 140, perMealProteinGrams: 47 })
    expect(parseGoals(JSON.stringify(proteinOnly))).toEqual(proteinOnly)
  })
})
