import { useState } from 'react'
import {
  AVOIDABLE_TRAITS,
  CUSTOM_FOODS,
  LIMITS,
  MEAT_RULES,
  NO_CUSTOM_RULES,
  parseAvoidWords,
  parseLimit,
  type CustomFoodId,
  type CustomRules,
  type LimitKey,
} from '../shared/customRules.ts'
import PlanNameField, { DeletePlanButton, type PlanOptions } from './PlanNameField.tsx'

/** No gluten and No milk: allergies that apply to every diet, so turning one on doesn't personalize the diet. */
export interface Allergies {
  glutenFree: boolean
  lactoseIntolerant: boolean
}

interface CustomRulesBuilderProps {
  /** The first line, saying whose rules these are. */
  intro: string
  rules: CustomRules
  allergies: Allergies
  onSave: (rules: CustomRules, allergies: Allergies) => void
  /** The plan name box above Save: with a name, Save keeps these rules as a named plan. */
  plan: PlanOptions & { onSave: (name: string, rules: CustomRules, allergies: Allergies) => void }
  /** For a listed diet: going back to its default rules. Without it, the builder offers Clear all instead. */
  reset?: {
    label: string
    rules: CustomRules
    /** True once the diet has been personalized and saved. */
    canReset: boolean
    onReset: () => void
  }
}

type Draft = Omit<CustomRules, 'avoidWords' | LimitKey> & { avoidWords: string } & Record<LimitKey, string>

function draftFrom(rules: CustomRules): Draft {
  const limits = Object.fromEntries(LIMITS.map(({ key }) => [key, rules[key]?.toString() ?? '']))
  return { ...rules, avoidWords: rules.avoidWords.join(', '), ...(limits as Record<LimitKey, string>) }
}

function toggled<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((other) => other !== item) : [...list, item]
}

interface ChipListProps<T extends string> {
  label: string
  options: readonly { id: T; label: string }[]
  picked: readonly T[]
  onToggle: (id: T) => void
}

function ChipList<T extends string>({ label, options, picked, onToggle }: ChipListProps<T>) {
  return (
    <div className="allergy-chips" role="group" aria-label={label}>
      {options.map((option) => {
        const on = picked.includes(option.id)
        return (
          <button key={option.id} type="button" className="chip" aria-pressed={on} onClick={() => onToggle(option.id)}>
            {on ? '✓ ' : '+ '}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

const GLUTEN = 'Gluten'
// Milk sits with Gluten under Allergies, as No milk does on the welcome card; it isn't repeated under I don't eat.
const MILK = 'Milk'
const TRAIT_OPTIONS = [GLUTEN, MILK, ...AVOIDABLE_TRAITS].map((trait) => ({ id: trait, label: trait }))
const FOOD_OPTIONS = CUSTOM_FOODS.filter((food) => food.id !== 'milk')

/** Opens under the picked diet in Settings' Diet list: foods to avoid, meat rules, and limits per dish. */
export default function CustomRulesBuilder({ intro, rules, allergies, onSave, plan, reset }: CustomRulesBuilderProps) {
  const [draft, setDraft] = useState(() => draftFrom(rules))
  const [draftAllergies, setDraftAllergies] = useState(allergies)
  const [status, setStatus] = useState<'idle' | 'saved' | 'saved plan' | 'invalid' | 'reset'>(
    plan.justSaved ? 'saved plan' : 'idle',
  )
  const [planName, setPlanName] = useState(plan.initialName)
  const [triedPlanName, setTriedPlanName] = useState(false)
  // A new plan's name is optional; a saved plan's isn't.
  const namingPlan = plan.editing || planName.trim() !== ''
  const planNameError = triedPlanName && namingPlan ? plan.nameError(planName) : null
  // Unsaved changes to a listed diet can be undone with the same button as saved ones.
  const differsFromDefault = reset !== undefined && JSON.stringify(draft) !== JSON.stringify(draftFrom(reset.rules))

  const limits = Object.fromEntries(LIMITS.map(({ key }) => [key, parseLimit(draft[key])])) as Record<
    LimitKey,
    ReturnType<typeof parseLimit>
  >
  const edit = (changes: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...changes }))
    setStatus('idle')
  }
  const editAllergies = (changes: Partial<Allergies>) => {
    setDraftAllergies((current) => ({ ...current, ...changes }))
    setStatus('idle')
  }
  // One Milk switch: a food rule for diets that rule it out (vegan) and the No milk allergy for everyone else.
  const avoidsMilk = draft.avoidFoods.includes('milk') || draftAllergies.lactoseIntolerant
  const toggleMilk = () => {
    if (avoidsMilk) {
      edit({ avoidFoods: draft.avoidFoods.filter((food) => food !== 'milk') })
      editAllergies({ lactoseIntolerant: false })
    } else editAllergies({ lactoseIntolerant: true })
  }
  const toggleFood = (id: CustomFoodId) => edit({ avoidFoods: toggled(draft.avoidFoods, id) })
  const toggleTrait = (trait: string) => {
    if (trait === GLUTEN) editAllergies({ glutenFree: !draftAllergies.glutenFree })
    else if (trait === MILK) toggleMilk()
    else edit({ avoidTraits: toggled(draft.avoidTraits, trait) })
  }

  /** The draft as rules to save, or null (with the errors shown) when a limit box isn't a valid number. */
  const validRules = (): CustomRules | null => {
    if (LIMITS.some(({ key }) => limits[key].error)) {
      setStatus('invalid')
      return null
    }
    return {
      avoidFoods: CUSTOM_FOODS.map((food) => food.id).filter((id) => draft.avoidFoods.includes(id)),
      meat: draft.meat,
      avoidTraits: AVOIDABLE_TRAITS.filter((trait) => draft.avoidTraits.includes(trait)),
      avoidWords: parseAvoidWords(draft.avoidWords),
      maxSodiumMg: limits.maxSodiumMg.value,
      maxCarbsGrams: limits.maxCarbsGrams.value,
      maxSugarGrams: limits.maxSugarGrams.value,
      maxFatGrams: limits.maxFatGrams.value,
      maxCalories: limits.maxCalories.value,
    }
  }
  /** The one Save: uses the rules, and with a plan name also keeps them as that plan. */
  const save = () => {
    setTriedPlanName(true)
    const saved = validRules()
    if (!saved || (namingPlan && plan.nameError(planName) !== null)) return
    if (namingPlan) plan.onSave(planName, saved, draftAllergies)
    else onSave(saved, draftAllergies)
    setDraft(draftFrom(saved))
    setStatus(namingPlan ? 'saved plan' : 'saved')
  }
  const backToDefault = () => {
    if (!reset) return
    reset.onReset()
    setDraft(draftFrom(reset.rules))
    setStatus('reset')
  }
  const clear = () => {
    const none = { glutenFree: false, lactoseIntolerant: false }
    onSave(NO_CUSTOM_RULES, none)
    setDraft(draftFrom(NO_CUSTOM_RULES))
    setDraftAllergies(none)
    setStatus('saved')
  }

  const noMeat = draft.avoidFoods.includes('meat')

  return (
    <div className="custom-rules">
      <p className="custom-rules-intro">{intro}</p>
      <p className="plate-hint">Dishes that break a rule say Avoid, and say why. Nothing changes until you save.</p>

      <h3 className="settings-subheading">I don't eat</h3>
      <ChipList<CustomFoodId>
        label="Foods to avoid"
        options={FOOD_OPTIONS}
        picked={draft.avoidFoods}
        onToggle={toggleFood}
      />

      {!noMeat && (
        <>
          <h3 className="settings-subheading">Meat I eat</h3>
          <div className="allergy-chips" role="group" aria-label="Meat I eat">
            {MEAT_RULES.map((rule) => (
              <button
                key={rule.id}
                type="button"
                className="chip"
                aria-pressed={draft.meat === rule.id}
                onClick={() => edit({ meat: rule.id })}
              >
                {draft.meat === rule.id ? '✓ ' : ''}
                {rule.label}
              </button>
            ))}
          </div>
          {draft.meat !== 'any' && (
            <p className="plate-hint">Meat the dining hall hasn't labeled {draft.meat} says Avoid.</p>
          )}
        </>
      )}

      <h3 className="settings-subheading">Allergies</h3>
      <ChipList
        label="Allergens to avoid"
        options={TRAIT_OPTIONS}
        picked={[
          ...(draftAllergies.glutenFree ? [GLUTEN] : []),
          ...(avoidsMilk ? [MILK] : []),
          ...draft.avoidTraits,
        ]}
        onToggle={toggleTrait}
      />
      <p className="plate-hint">Gluten and Milk stay on if you switch to another diet.</p>

      <label className="custom-rules-field">
        <span>Anything else, separated by commas</span>
        <input
          type="text"
          value={draft.avoidWords}
          onChange={(event) => edit({ avoidWords: event.target.value })}
          aria-label="Other ingredients to avoid, separated by commas"
          autoCapitalize="none"
        />
      </label>

      <h3 className="settings-subheading">Limits per dish</h3>
      <p className="plate-hint">Leave a box blank for no limit. Numbers are per serving, from the dining hall label.</p>
      {LIMITS.map(({ key, label, unit, hint }) => (
        <div key={key} className="custom-rules-limit">
          <label className="goals-inputs">
            <span className="custom-rules-limit-name">{label} up to</span>
            <input
              inputMode="numeric"
              value={draft[key]}
              onChange={(event) => edit({ [key]: event.target.value })}
              aria-label={`Most ${label.toLowerCase()} per dish, in ${unit}`}
              aria-invalid={limits[key].error !== null}
            />{' '}
            {unit}
          </label>
          {limits[key].error ? (
            <p className="goals-error custom-rules-error">{limits[key].error}</p>
          ) : (
            hint && <p className="plate-hint">{hint}</p>
          )}
        </div>
      ))}

      <PlanNameField
        name={planName}
        onNameChange={(name) => {
          setPlanName(name)
          setStatus('idle')
        }}
        editing={plan.editing}
        placeholder={plan.placeholder}
        error={planNameError}
      />

      <div className="custom-rules-actions">
        <button type="button" className="choice-button" onClick={save}>
          Save
        </button>
        {reset
          ? (reset.canReset || differsFromDefault) && (
              <button type="button" className="small-button" onClick={backToDefault}>
                {reset.label}
              </button>
            )
          : !plan.editing && (
              <button type="button" className="small-button" onClick={clear}>
                Clear all
              </button>
            )}
      </div>
      {status === 'invalid' && (
        <p className="goals-error custom-rules-error" role="alert">
          Fix the boxes marked above, then save again.
        </p>
      )}
      {status === 'saved' && (
        <p className="settings-card-text settings-done" role="status">
          ✓ Saved. The menu now checks your rules.
        </p>
      )}
      {status === 'saved plan' && (
        <p className="settings-card-text settings-done" role="status">
          ✓ Saved as {planName.trim()}. Switch plans anytime from Diet at the top.
        </p>
      )}
      {status === 'reset' && (
        <p className="settings-card-text settings-done" role="status">
          ✓ Back to the default.
        </p>
      )}
      {plan.onDelete && <DeletePlanButton planName={plan.initialName} onDelete={plan.onDelete} />}
    </div>
  )
}
