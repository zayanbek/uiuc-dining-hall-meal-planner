import { useState } from 'react'
import type { MenuItem } from '../../shared/menuTypes.ts'
import { foodGroup, GROUP_LABEL, type FoodGroup } from './foodGroups.ts'
import PlateCircle from './PlateCircle.tsx'
import { dishTotals } from './suggestPlate.ts'

interface MyMealTrayProps {
  items: MenuItem[]
  showMacros: boolean
  onShowMacrosChange: (show: boolean) => void
  onRemove: (item: MenuItem) => void
  onClear: () => void
  /** The log entry for the meal as it is now, or null while it isn't logged. */
  loggedEntryId: string | null
  onLog: () => void
  onUndoLog: (entryId: string) => void
}

/**
 * A meal the viewer picks dish by dish, drawn on the same plate as a suggested one: plain totals, no targets,
 * and an "I ate this" button. Tap a section to see or remove its dishes.
 */
export default function MyMealTray({
  items,
  showMacros,
  onShowMacrosChange,
  onRemove,
  onClear,
  loggedEntryId,
  onLog,
  onUndoLog,
}: MyMealTrayProps) {
  const [selectedGroup, setSelectedGroup] = useState<FoodGroup | null>(null)
  const itemsIn = (group: FoodGroup) => items.filter((item) => foodGroup(item) === group)
  const extras = itemsIn('extra')
  const selectGroup = (group: FoodGroup) => setSelectedGroup(selectedGroup === group ? null : group)
  const totals = dishTotals(items)
  // Fat is not saved in the log, so it is only shown here.
  const fatGrams = items.reduce((total, item) => total + (item.nutrition?.fatGrams ?? 0), 0)

  return (
    <section className="my-meal" aria-label="My meal">
      <div className="plate-header">
        <h2 className="section-title">🍴 My meal</h2>
        <button type="button" className="small-button" onClick={onClear}>
          Clear
        </button>
      </div>
      <PlateCircle
        dishNamesIn={(group) => itemsIn(group).map((item) => item.name)}
        selectedGroup={selectedGroup === 'extra' ? null : selectedGroup}
        onSelectGroup={selectGroup}
        emptyTextFor={() => 'None yet'}
        tapHint="Tap to see or remove."
      />
      {extras.length > 0 && (
        <button
          type="button"
          className="extras-button"
          aria-pressed={selectedGroup === 'extra'}
          onClick={() => selectGroup('extra')}
        >
          <strong>Extras:</strong> {extras.map((item) => item.name).join(', ')}
        </button>
      )}

      {selectedGroup === null ? (
        <p className="plate-hint">Tap a section to see or remove its dishes. Add more with + on the menu below.</p>
      ) : (
        <div className={`section-detail section-detail-${selectedGroup}`}>
          <h3>{GROUP_LABEL[selectedGroup]}</h3>
          {itemsIn(selectedGroup).length === 0 && (
            <p className="dish-detail">
              No {GROUP_LABEL[selectedGroup].toLowerCase()} yet. Add some with + on the menu below.
            </p>
          )}
          <ul className="my-meal-list">
            {itemsIn(selectedGroup).map((item) => (
              <li key={item.name} className="my-meal-item">
                <span className="dish-name">{item.name}</span>
                {showMacros && item.nutrition?.calories != null && (
                  <span className="dish-detail">{item.nutrition.calories} cal</span>
                )}
                <button
                  type="button"
                  className="my-meal-button in-my-meal"
                  aria-label={`Remove ${item.name} from my meal`}
                  onClick={() => onRemove(item)}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <label className="toggle">
        <input type="checkbox" checked={showMacros} onChange={(event) => onShowMacrosChange(event.target.checked)} />
        Show calories and macros
      </label>
      {showMacros && (
        <p className="plate-totals">
          <strong>{totals.calories}</strong> cal · {totals.proteinGrams} g protein · {totals.carbsGrams} g carbs ·{' '}
          {fatGrams} g fat · {totals.fiberGrams} g fiber
        </p>
      )}

      {loggedEntryId === null ? (
        <button type="button" className="ate-button" onClick={onLog}>
          🍽️ I ate this
        </button>
      ) : (
        <p className="ate-confirmation" role="status">
          <span>✓ Logged to your meal log</span>
          <button type="button" className="link-button" onClick={() => onUndoLog(loggedEntryId)}>
            Undo
          </button>
        </p>
      )}
    </section>
  )
}
