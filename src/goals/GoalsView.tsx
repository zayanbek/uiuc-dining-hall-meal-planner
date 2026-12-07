import { useState } from 'react'
import FormField from '../FormField.tsx'
import SegmentedControl from '../SegmentedControl.tsx'
import { ACTIVITIES, GOALS, MINIMUM_DAILY_CALORIES, targetsFor, type Activity, type Goals } from './goals.ts'
import {
  formFromGoals,
  goalsFromForm,
  typedFormAfterSwitch,
  typedFormFromGoals,
  typedTargetsFromForm,
  type GoalsForm,
  type TypedForm,
} from './goalsForm.ts'

interface GoalsViewProps {
  savedGoals: Goals | null
  onSave: (goals: Goals | null) => void
}

type Mode = 'worked out' | 'typed'

const OUTCOME_MESSAGES = {
  saved: 'Saved ✓ The plate and the log now use these targets.',
  cleared: 'Cleared. The app is back to 30 g of protein per plate.',
}

/**
 * Daily calorie and protein targets, either worked out from personal details or typed in by someone who already
 * knows their numbers. Saved on this device only.
 */
export default function GoalsView({ savedGoals, onSave }: GoalsViewProps) {
  const [mode, setMode] = useState<Mode>(savedGoals?.kind === 'typed' ? 'typed' : 'worked out')
  const [form, setForm] = useState<GoalsForm>(() => formFromGoals(savedGoals))
  const [typedForm, setTypedForm] = useState<TypedForm>(() => typedFormFromGoals(savedGoals))
  // Errors appear once someone tries to save, not while they are still typing their first number.
  const [triedToSave, setTriedToSave] = useState(false)
  // What the last Save or Clear did, until something changes; null before either.
  const [outcome, setOutcome] = useState<keyof typeof OUTCOME_MESSAGES | null>(null)

  const { goals: workedOutGoals, errors } = goalsFromForm(form)
  const { goals: typedGoals, errors: typedErrors } = typedTargetsFromForm(typedForm)
  const goals = mode === 'typed' ? typedGoals : workedOutGoals
  const preview = goals ? targetsFor(goals) : null
  const update = (changes: Partial<GoalsForm>) => {
    setForm((current) => ({ ...current, ...changes }))
    setOutcome(null)
  }
  const updateTyped = (changes: Partial<TypedForm>) => {
    setTypedForm((current) => ({ ...current, ...changes }))
    setOutcome(null)
  }
  const changeMode = (picked: Mode) => {
    setMode(picked)
    if (picked === 'typed') setTypedForm((current) => typedFormAfterSwitch(current, workedOutGoals))
    // A switch to the other way starts fresh: no errors until its Save is tried.
    setTriedToSave(false)
    setOutcome(null)
  }
  const save = () => {
    setTriedToSave(true)
    if (!goals) return
    onSave(goals)
    setOutcome('saved')
  }
  const clear = () => {
    onSave(null)
    setForm(formFromGoals(null))
    setTypedForm(typedFormFromGoals(null))
    setTriedToSave(false)
    setOutcome('cleared')
  }
  const imperial = form.units === 'imperial'

  return (
    <>
      <h1>Your goals</h1>
      <p className="subtitle">
        Used for your daily calorie and protein targets. Saved only on this device. These are general estimates, not
        medical advice. The dining services dietitian can help with personal targets (text TXTRDN to 55744).
      </p>

      <form
        className="goals-form"
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <SegmentedControl
          label="How to set your targets"
          segments={[
            { value: 'worked out', label: 'Work them out for me' },
            { value: 'typed', label: 'I know my numbers' },
          ]}
          value={mode}
          onChange={changeMode}
        />

        {mode === 'typed' ? (
          <>
            <FormField label="Daily protein" error={typedErrors.protein} showError={triedToSave}>
              <label className="goals-inputs">
                <input
                  inputMode="numeric"
                  value={typedForm.protein}
                  onChange={(event) => updateTyped({ protein: event.target.value })}
                  aria-label="Daily protein in grams"
                />{' '}
                g
              </label>
            </FormField>
            <FormField label="Daily calories (optional)" error={typedErrors.calories} showError={triedToSave}>
              <label className="goals-inputs">
                <input
                  inputMode="numeric"
                  value={typedForm.calories}
                  onChange={(event) => updateTyped({ calories: event.target.value })}
                  aria-label="Daily calories"
                />{' '}
                calories
              </label>
            </FormField>
          </>
        ) : (
          <>
            <SegmentedControl
              label="Units"
              segments={[
                { value: 'imperial', label: 'lb · ft' },
                { value: 'metric', label: 'kg · cm' },
              ]}
              value={form.units}
              onChange={(units) => update({ units })}
            />

            <FormField label="Height" error={errors.height} showError={triedToSave}>
              {imperial ? (
                <span className="goals-inputs">
                  <label>
                    <input
                      inputMode="numeric"
                      value={form.feet}
                      onChange={(event) => update({ feet: event.target.value })}
                      aria-label="Feet"
                    />{' '}
                    ft
                  </label>
                  <label>
                    <input
                      inputMode="numeric"
                      value={form.inches}
                      onChange={(event) => update({ inches: event.target.value })}
                      aria-label="Inches"
                    />{' '}
                    in
                  </label>
                </span>
              ) : (
                <label className="goals-inputs">
                  <input
                    inputMode="numeric"
                    value={form.heightCm}
                    onChange={(event) => update({ heightCm: event.target.value })}
                    aria-label="Height in centimeters"
                  />{' '}
                  cm
                </label>
              )}
            </FormField>

            <FormField label="Weight" error={errors.weight} showError={triedToSave}>
              <label className="goals-inputs">
                <input
                  inputMode="decimal"
                  value={imperial ? form.pounds : form.weightKg}
                  onChange={(event) =>
                    update(imperial ? { pounds: event.target.value } : { weightKg: event.target.value })
                  }
                  aria-label={imperial ? 'Weight in pounds' : 'Weight in kilograms'}
                />{' '}
                {imperial ? 'lb' : 'kg'}
              </label>
            </FormField>

            <FormField label="Age" error={errors.age} showError={triedToSave}>
              <label className="goals-inputs">
                <input
                  inputMode="numeric"
                  value={form.age}
                  onChange={(event) => update({ age: event.target.value })}
                  aria-label="Age in years"
                />{' '}
                years
              </label>
            </FormField>

            <FormField label="Sex (the formula differs slightly)" showError={false}>
              <SegmentedControl
                label="Sex"
                segments={[
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                  { value: 'unspecified', label: 'Prefer not to say' },
                ]}
                value={form.sex}
                onChange={(sex) => update({ sex })}
              />
            </FormField>

            <FormField label="Activity level" showError={false}>
              <select
                className="goals-select"
                aria-label="Activity level"
                value={form.activity}
                onChange={(event) => update({ activity: event.target.value as Activity })}
              >
                {ACTIVITIES.map((activity) => (
                  <option key={activity.id} value={activity.id}>
                    {activity.label}
                  </option>
                ))}
              </select>
              {/* The box shows one line, so the longer description goes underneath, where it can wrap on a phone. */}
              <span className="plate-hint goals-activity-description">
                {ACTIVITIES.find((activity) => activity.id === form.activity)?.description}
              </span>
            </FormField>

            <FormField label="Goal" showError={false}>
              <SegmentedControl
                label="Goal"
                segments={GOALS.map((goal) => ({
                  value: goal.id,
                  label: goal.label,
                }))}
                value={form.goal}
                onChange={(goal) => update({ goal })}
              />
            </FormField>
          </>
        )}

        <section className="goals-targets" aria-live="polite">
          <h2 className="section-title">Your daily targets</h2>
          {preview ? (
            <>
              <p className="goals-target-numbers">
                {preview.dailyCalories === null ? (
                  <>
                    <strong>{preview.dailyProteinGrams} g</strong> protein · no calorie target
                  </>
                ) : (
                  <>
                    <strong>{preview.dailyCalories.toLocaleString()}</strong> calories ·{' '}
                    <strong>{preview.dailyProteinGrams} g</strong> protein
                  </>
                )}
              </p>
              <p className="plate-hint">
                About {preview.perMealProteinGrams} g of protein per plate, over three meals.
                {preview.dailyCalories === MINIMUM_DAILY_CALORIES &&
                  ` Calories are held at ${MINIMUM_DAILY_CALORIES.toLocaleString()}, a common safe minimum.`}
              </p>
            </>
          ) : (
            <p className="plate-hint">
              {mode === 'typed'
                ? 'Type your daily protein to see it per plate. Calories are optional.'
                : 'Fill in height, weight, and age to see your targets.'}
            </p>
          )}
        </section>

        <button type="submit" className="build-plate-button goals-save">
          {/* The button itself says it saved, since the message below it can be under the fold on a phone. */}
          <span className="build-plate-title">{outcome === 'saved' ? '✓ Saved' : 'Save goals'}</span>
        </button>
        {outcome && (
          <p className="ate-confirmation" role="status">
            {OUTCOME_MESSAGES[outcome]}
          </p>
        )}
        {savedGoals && (
          <button type="button" className="link-button" onClick={clear}>
            Clear goals
          </button>
        )}
      </form>
    </>
  )
}
