import { useState } from 'react'
import FormField from '../FormField.tsx'
import { LOG_MEALS, type LogMeal, type OutsideFood } from '../mealLog.ts'
import SegmentedControl from '../SegmentedControl.tsx'
import { EMPTY_OUTSIDE_FOOD_FORM, outsideFoodDetail, outsideFoodFromForm, type OutsideFoodForm } from './outsideFood.ts'

interface AddOutsideFoodProps {
  savedFoods: OutsideFood[]
  /** The meal picked when the panel opens. */
  defaultMeal: LogMeal
  /** Logs one serving to today, and saves the food when it was typed in; returns the new log entry's id. */
  onAdd: (food: OutsideFood, meal: LogMeal, typedIn: boolean) => string
  onUndo: (entryId: string) => void
  onForget: (foodName: string) => void
  /** What was added last, shown under the button with Undo. Kept by Log, so it survives Log's first entry. */
  lastAdded: AddedFood | null
  onLastAddedChange: (added: AddedFood | null) => void
}

export interface AddedFood {
  entryId: string
  text: string
}

type NumberField = Exclude<keyof OutsideFoodForm, 'name'>

const NUMBER_FIELDS: { field: NumberField; label: string; unit: string; spoken: string }[] = [
  { field: 'calories', label: 'Calories', unit: 'cal', spoken: 'Calories' },
  { field: 'protein', label: 'Protein', unit: 'g', spoken: 'Protein in grams' },
  { field: 'carbs', label: 'Carbs (optional)', unit: 'g', spoken: 'Carbs in grams' },
  { field: 'fiber', label: 'Fiber (optional)', unit: 'g', spoken: 'Fiber in grams' },
]

/**
 * On Log: a button that opens a panel to add food from outside the dining halls to today, either a saved food with
 * one tap or a new one typed in. What was added shows under the button, with Undo.
 */
export default function AddOutsideFood({
  savedFoods,
  defaultMeal,
  onAdd,
  onUndo,
  onForget,
  lastAdded,
  onLastAddedChange,
}: AddOutsideFoodProps) {
  const [open, setOpen] = useState(false)
  const [meal, setMeal] = useState<LogMeal>(defaultMeal)
  const [form, setForm] = useState<OutsideFoodForm>(EMPTY_OUTSIDE_FOOD_FORM)
  const [triedToAdd, setTriedToAdd] = useState(false)
  const { food, errors } = outsideFoodFromForm(form)

  const openPanel = () => {
    setMeal(defaultMeal)
    onLastAddedChange(null)
    setOpen(true)
  }
  const closePanel = () => {
    setOpen(false)
    setForm(EMPTY_OUTSIDE_FOOD_FORM)
    setTriedToAdd(false)
  }
  const add = (added: OutsideFood, typedIn: boolean) => {
    const entryId = onAdd(added, meal, typedIn)
    onLastAddedChange({ entryId, text: `✓ Added ${added.name} to today's ${meal.toLowerCase()}` })
    closePanel()
  }
  const undo = () => {
    if (lastAdded) onUndo(lastAdded.entryId)
    onLastAddedChange(null)
  }

  if (!open) {
    return (
      <div className="add-food">
        <button type="button" className="choice-button stacked-button" onClick={openPanel}>
          ＋ Add food from outside the halls
        </button>
        {lastAdded && (
          <p className="ate-confirmation" role="status">
            <span>{lastAdded.text}</span>
            <button type="button" className="link-button" onClick={undo}>
              Undo
            </button>
          </p>
        )}
      </div>
    )
  }

  return (
    <section className="add-food add-food-panel" aria-labelledby="add-food-title">
      <div className="plate-header">
        <h2 id="add-food-title" className="section-title">
          Add outside food
        </h2>
        <button type="button" className="small-button" onClick={closePanel}>
          Cancel
        </button>
      </div>
      <p className="plate-hint">Snacks, protein bars, or a meal out. It's added to today as one serving.</p>
      <SegmentedControl
        label="Meal"
        segments={LOG_MEALS.map((option) => ({ value: option, label: option }))}
        value={meal}
        onChange={setMeal}
      />

      {savedFoods.length > 0 && (
        <>
          <h3 className="add-food-heading">Your foods</h3>
          <ul className="saved-foods">
            {savedFoods.map((saved) => (
              <li key={saved.name} className="saved-food">
                <span className="saved-food-text">
                  <span className="saved-food-name">{saved.name}</span>
                  <span className="dish-detail">{outsideFoodDetail(saved)}</span>
                </span>
                <button
                  type="button"
                  className="small-button"
                  aria-label={`Add ${saved.name}`}
                  onClick={() => add(saved, false)}
                >
                  ＋ Add
                </button>
                <button
                  type="button"
                  className="link-button"
                  aria-label={`Forget ${saved.name}`}
                  onClick={() => onForget(saved.name)}
                >
                  Forget
                </button>
              </li>
            ))}
          </ul>
          <h3 className="add-food-heading">Something new</h3>
        </>
      )}

      <form
        className="goals-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setTriedToAdd(true)
          if (food) add(food, true)
        }}
      >
        <FormField label="Name" error={errors.name} showError={triedToAdd}>
          <input
            className="food-name-input"
            value={form.name}
            placeholder="Protein bar"
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            aria-label="Food name"
          />
        </FormField>
        {NUMBER_FIELDS.map(({ field, label, unit, spoken }) => (
          <FormField key={field} label={label} error={errors[field]} showError={triedToAdd}>
            <label className="goals-inputs">
              <input
                inputMode="decimal"
                value={form[field]}
                onChange={(event) => setForm({ ...form, [field]: event.target.value })}
                aria-label={spoken}
              />{' '}
              {unit}
            </label>
          </FormField>
        ))}
        <button type="submit" className="build-plate-button goals-save">
          <span className="build-plate-title">Add to today's log</span>
        </button>
      </form>
    </section>
  )
}
