import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { NO_CUSTOM_RULES, formatRuleItems, ruleChanges, sameRules, type CustomRules } from '../shared/customRules.ts'
import {
  DIET_PRESETS,
  DIETS,
  activePlan,
  findDiet,
  switchDiet,
  type DietProfile,
  type PresetDietId,
  type SavedPlan,
} from '../shared/dietCheck.ts'
import { deletePlan, nextPlanName, planNameError, savePlan, switchToPlan } from '../shared/savedPlans.ts'
import CustomRulesBuilder, { type Allergies } from './CustomRulesBuilder.tsx'
import { planOptionId } from './dietOptions.ts'

interface DietListProps {
  profile: DietProfile
  onProfileChange: (changes: Partial<DietProfile>) => void
  /** Scroll to the picked diet's rules, after "Build your own" was picked in the top bar or welcome card. */
  scrollToPicked: boolean
}

/** A saved plan's second line: what it started from and what it changes, kept short. */
function planDetail(plan: SavedPlan): string {
  const base = plan.basedOn ? [{ avoid: false, text: `${findDiet(plan.basedOn)?.label} base` }] : []
  const changes = ruleChanges(plan.rules, plan.basedOn ? DIET_PRESETS[plan.basedOn] : NO_CUSTOM_RULES)
  return formatRuleItems([...base, ...changes], 3) || 'No rules, so every dish is OK'
}

interface DietRowProps {
  label: string
  detail: string
  picked: boolean
  pickedRef: RefObject<HTMLButtonElement | null>
  onPick: () => void
  children: ReactNode
}

/** One row of the list; the picked row grows open to show its children (the builder). */
function DietRow({ label, detail, picked, pickedRef, onPick, children }: DietRowProps) {
  return (
    <div>
      <button
        type="button"
        ref={picked ? pickedRef : undefined}
        role="radio"
        aria-checked={picked}
        className="picker-option"
        onClick={onPick}
      >
        <span className="picker-option-text">
          <span className="picker-option-label">{label}</span>
          <span className="picker-option-detail">{detail}</span>
        </span>
        {picked && (
          <span className="picker-check" aria-hidden="true">
            ✓
          </span>
        )}
      </button>
      {picked && children}
    </div>
  )
}

/**
 * Settings' Diet list: saved plans first, then the listed diets. The picked one grows open into the builder: a saved
 * plan to edit, rename, or delete; a listed diet with its rules filled in, ready to personalize, with a way back to
 * its default; "Build your own" from your own rules. Any of them can be saved as a named plan.
 */
export default function DietList({ profile, onProfileChange, scrollToPicked }: DietListProps) {
  const plans = profile.plans ?? []
  const plan = activePlan(profile)
  // A personalized Halal is saved as custom rules, but it still belongs on Halal's row.
  const personalized = !plan && profile.diet === 'custom' && profile.customBasedOn !== undefined
  const pickedRow = plan
    ? planOptionId(plan.id)
    : profile.diet === 'custom' && profile.customBasedOn
      ? profile.customBasedOn
      : profile.diet
  // Saving a plan from another row moves the pick to the plan's row, which then opens saying it was saved.
  const [justSavedId, setJustSavedId] = useState<string | null>(null)
  const pickedRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (scrollToPicked) pickedRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [scrollToPicked])

  const allergies = { glutenFree: profile.glutenFree, lactoseIntolerant: profile.lactoseIntolerant }
  const saveAsPlan = (name: string, rules: CustomRules, saved: Allergies, basedOn?: PresetDietId, id?: string) => {
    const changes = savePlan(profile, { id, name, rules, basedOn }, () => crypto.randomUUID())
    setJustSavedId(changes.planId ?? null)
    onProfileChange({ ...changes, ...saved })
  }
  const newPlanBox = (basedOn?: PresetDietId) => ({
    initialName: '',
    placeholder: nextPlanName(plans),
    editing: false,
    nameError: (name: string) => planNameError(name, plans),
    onSave: (name: string, rules: CustomRules, saved: Allergies) => saveAsPlan(name, rules, saved, basedOn),
  })
  const rowProps = (id: string, onPick: () => void) => ({
    picked: id === pickedRow,
    pickedRef,
    onPick: () => {
      setJustSavedId(null)
      if (id !== pickedRow) onPick()
    },
  })

  return (
    <div className="settings-card settings-diets" role="radiogroup" aria-label="Diet">
      {plans.map((saved) => (
        <DietRow
          key={saved.id}
          {...rowProps(planOptionId(saved.id), () => onProfileChange(switchToPlan(saved)))}
          label={`📋 ${saved.name}`}
          detail={planDetail(saved)}
        >
          <CustomRulesBuilder
            intro={`📋 ${saved.name}: change it, then tap Save below.`}
            rules={saved.rules}
            allergies={allergies}
            onSave={() => undefined}
            plan={{
              initialName: saved.name,
              editing: true,
              justSaved: justSavedId === saved.id,
              nameError: (name) => planNameError(name, plans, saved.id),
              onSave: (name, rules, allergiesNow) => saveAsPlan(name, rules, allergiesNow, saved.basedOn, saved.id),
              onDelete: () => onProfileChange(deletePlan(profile, saved.id)),
            }}
          />
        </DietRow>
      ))}

      {DIETS.map((diet) => {
        const label =
          diet.id === 'custom'
            ? `🛠️ ${diet.label}`
            : personalized && diet.id === pickedRow
              ? `${diet.label} (yours)`
              : diet.label
        return (
          <DietRow
            key={diet.id}
            {...rowProps(diet.id, () => onProfileChange(switchDiet(profile, diet.id)))}
            label={label}
            detail={diet.description}
          >
            {diet.id === 'custom' ? (
              <CustomRulesBuilder
                intro="Pick what you don't eat and any limits."
                rules={profile.custom ?? NO_CUSTOM_RULES}
                allergies={allergies}
                onSave={(custom, saved) => onProfileChange({ custom, ...saved })}
                plan={newPlanBox()}
              />
            ) : (
              <CustomRulesBuilder
                intro={
                  personalized
                    ? `Your version of ${diet.label}.`
                    : `✏️ This is what ${diet.label} checks. Change anything and save to make it your own.`
                }
                rules={personalized ? (profile.custom ?? NO_CUSTOM_RULES) : DIET_PRESETS[diet.id]}
                allergies={allergies}
                onSave={(custom, saved) =>
                  // Saving the diet's own rules (say, only turning on Gluten) keeps the listed diet, not "yours".
                  onProfileChange(
                    sameRules(custom, DIET_PRESETS[diet.id])
                      ? { ...switchDiet(profile, diet.id), ...saved }
                      : { diet: 'custom', custom, customBasedOn: diet.id, ...saved },
                  )
                }
                plan={newPlanBox(diet.id)}
                reset={{
                  label: `↺ Back to the ${diet.label} default`,
                  rules: DIET_PRESETS[diet.id],
                  canReset: personalized,
                  onReset: () => onProfileChange(switchDiet(profile, diet.id)),
                }}
              />
            )}
          </DietRow>
        )
      })}
    </div>
  )
}
