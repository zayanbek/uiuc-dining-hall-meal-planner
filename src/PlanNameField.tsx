import { useState } from 'react'
import { MAX_PLAN_NAME_LENGTH } from '../shared/savedPlans.ts'

/** What the diet builder needs to name, save, or delete a plan; its one Save button does the saving. */
export interface PlanOptions {
  /** The plan's own name when editing a saved plan; empty for a new one. */
  initialName: string
  /** A suggested name for a new plan, shown greyed out in the empty box. */
  placeholder?: string
  /** Set when editing a saved plan: the name is required, Save updates it, and it can be deleted. */
  editing: boolean
  nameError: (name: string) => string | null
  onDelete?: () => void
  /** Opens already saying "✓ Saved", for a plan just saved from another diet's row. */
  justSaved?: boolean
}

interface PlanNameFieldProps {
  name: string
  onNameChange: (name: string) => void
  editing: boolean
  placeholder?: string
  /** Shown once Save was tapped with a name that isn't right. */
  error: string | null
}

/**
 * The plan name box at the bottom of the diet builder. Blank (for a new plan), Save just uses the rules; with a name,
 * Save also keeps them as a plan to switch to from Diet at the top.
 */
export default function PlanNameField({ name, onNameChange, editing, placeholder, error }: PlanNameFieldProps) {
  return (
    <section className="plan-save" aria-label={editing ? 'This plan' : 'Save as a plan'}>
      <h3 className="settings-subheading">{editing ? '📋 This plan' : '📋 Save as a plan (optional)'}</h3>
      {!editing && (
        <p className="plate-hint">
          Type a name to keep these rules as a plan you can switch to from Diet at the top. Leave it blank to just use
          them.
        </p>
      )}
      <label className="custom-rules-field plan-save-name">
        <span>Plan name</span>
        <input
          type="text"
          value={name}
          placeholder={placeholder}
          maxLength={MAX_PLAN_NAME_LENGTH + 10}
          onChange={(event) => onNameChange(event.target.value)}
          aria-invalid={error !== null}
        />
      </label>
      {error && (
        <p className="goals-error custom-rules-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

/** Deletes a saved plan; it can't be undone, so the first tap asks and the second deletes. */
export function DeletePlanButton({ planName, onDelete }: { planName: string; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="custom-rules-actions">
      {confirming ? (
        <>
          <button type="button" className="small-button danger-button" onClick={onDelete}>
            Yes, delete {planName}
          </button>
          <button type="button" className="small-button" onClick={() => setConfirming(false)}>
            Keep it
          </button>
        </>
      ) : (
        <button type="button" className="small-button" onClick={() => setConfirming(true)}>
          Delete this plan
        </button>
      )}
    </div>
  )
}
