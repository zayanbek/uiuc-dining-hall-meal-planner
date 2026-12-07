import { useEffect, useMemo, useRef, useState } from 'react'
import { findHall, type MealMenu } from '../shared/menuTypes.ts'
import { shortDayLabel } from './dateLabels.ts'
import type { LogEntry } from './mealLog.ts'
import { findCombos, type Combo } from './plate/buildYourOwn.ts'
import { caloriesLeftNote, proteinLeftNote, type PlateTarget } from './plate/dayTarget.ts'
import { GROUP_LABEL, type FoodGroup } from './plate/foodGroups.ts'
import { mainChoices } from './plate/mainChoices.ts'
import PlateCircle, { type PlateGroup } from './plate/PlateCircle.tsx'
import { repeatablePlates } from './plate/repeatPlates.ts'
import SegmentedControl from './SegmentedControl.tsx'
import type { BuiltPlate, MainPick } from './plate/savedPlate.ts'
import { servingGuide } from './plate/servingGuide.ts'
import {
  ADD_DISH_LABEL,
  choicesInGroup,
  dishLabel,
  emptySectionText,
  grainIsInMain,
  plateOptions,
  plateTotals,
  sameDishes,
  SERVING_CHOICES,
  servingsText,
  suggestPlate,
  swapChoices,
  type PlateOption,
  type PlateSlot,
} from './plate/suggestPlate.ts'
import type { MyRatings } from './ratings.ts'

const TRY_ANOTHER_ATTEMPTS = 10

/** Calories and protein for the servings on the plate, like "680 cal · 46 g protein for 2 servings". */
function nutritionLine(option: PlateOption, servings = 1): string {
  const nutrition = option.item.nutrition
  if (nutrition?.calories == null) return 'No nutrition info'
  const protein = nutrition.proteinGrams == null ? '?' : Math.round(nutrition.proteinGrams * servings)
  const line = `${Math.round(nutrition.calories * servings)} cal · ${protein} g protein`
  return servings === 1 ? line : `${line} for ${servingsText(servings)} servings`
}

/** How much one serving is, so it can be pictured on a tray; nothing when the label doesn't say. */
function ServingLine({ option }: { option: PlateOption }) {
  const guide = servingGuide(option.item.nutrition?.servingSize ?? '')
  return guide && <p className="dish-detail serving-line">One serving: {guide}</p>
}

/** One dish to pick from a list (a main, a swap, or a grain to add): its name, nutrition, and where it's served. */
function DishChoice({ option, isFavorite, onPick }: { option: PlateOption; isFavorite: boolean; onPick: () => void }) {
  return (
    <button type="button" className="swap-choice" onClick={onPick}>
      <span className="dish-name">
        {isFavorite && <span aria-label="Favorite">★ </span>}
        {option.item.name}
      </span>
      <span className="dish-detail">
        {nutritionLine(option)} · {option.stations.join(' or ')}
      </span>
    </button>
  )
}

interface PlateBuilderProps {
  menu: MealMenu
  preferHalalMeat: boolean
  proteinTargetGrams: number
  /** What is left of the day before this meal, for notes like "17 g left today after this plate". */
  dayTarget: PlateTarget
  /** Opens the Goals tab; null once personal goals are saved, so the default-target note disappears. */
  onSetGoals: (() => void) | null
  favorites: Set<string>
  /** Past plates and the viewer's own ratings, for offering highly rated plates again. */
  mealLog: LogEntry[]
  myRatings: MyRatings
  /** Saves the plate to the meal log and returns the new entry's id, so it can be undone. */
  onLogPlate: (slots: PlateSlot[]) => string
  onUndoLog: (entryId: string) => void
  /** The plate built for this hall, day, meal, and diet; App keeps it so it survives a visit to another tab. */
  plate: BuiltPlate | null
  onPlateChange: (plate: BuiltPlate | null) => void
}

/**
 * Asks for a main dish (or lets the app pick), then fills in a balanced plate around it from the meal's OK dishes,
 * drawn like MyPlate; tap a section to swap its dishes.
 */
export default function PlateBuilder({
  menu,
  preferHalalMeat,
  proteinTargetGrams,
  dayTarget,
  onSetGoals,
  favorites,
  mealLog,
  myRatings,
  onLogPlate,
  onUndoLog,
  plate,
  onPlateChange,
}: PlateBuilderProps) {
  const options = useMemo(() => plateOptions(menu), [menu])
  const pastPlates = useMemo(() => repeatablePlates(mealLog, myRatings, options), [mealLog, myRatings, options])
  const [selectedGroup, setSelectedGroup] = useState<PlateGroup | null>(null)
  // On a phone the circle fills the screen, so a tapped section's details are scrolled up into view.
  const sectionDetailRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selectedGroup === null) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    sectionDetailRef.current?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [selectedGroup])
  const [swappingIndex, setSwappingIndex] = useState<number | null>(null)
  // Whether the open section's "Add a …" list is open (Grains, Protein, and Vegetables have one).
  const [addingDish, setAddingDish] = useState(false)
  // When a build-your-own combo is possible, surprise plates take turns: combo, regular, combo...
  const [plateCount, setPlateCount] = useState(0)
  // The combos offered while the "Pick your main" list is open; null when it is closed.
  const [pickerCombos, setPickerCombos] = useState<Combo[] | null>(null)

  const openMainPicker = () => setPickerCombos(findCombos(menu.stations, preferHalalMeat, Math.random))

  // Set when Try another found no other plate to make, so the button doesn't seem to do nothing.
  const [nothingNew, setNothingNew] = useState(false)

  // The `count`th plate built: surprise plates take turns between a combo and a regular plate.
  const slotsFor = (pick: MainPick, count: number) => {
    let combo: Combo | null = pick.kind === 'combo' ? pick.combo : null
    if (pick.kind === 'surprise') {
      const combos = findCombos(menu.stations, preferHalalMeat, Math.random)
      if (combos.length > 0 && count % 2 === 0) combo = combos[Math.floor(Math.random() * combos.length)]
    }
    const mainDish = pick.kind === 'dish' ? pick.option : null
    return suggestPlate(options, preferHalalMeat, Math.random, proteinTargetGrams, combo, mainDish)
  }

  const showPlate = (pick: MainPick, newSlots: PlateSlot[], builtCount: number) => {
    onPlateChange({ slots: newSlots, main: pick, isRepeat: false, loggedEntryId: null })
    setPlateCount(builtCount)
    setPickerCombos(null)
    setSelectedGroup(null)
    setSwappingIndex(null)
    setNothingNew(false)
  }

  const buildPlate = (pick: MainPick) => showPlate(pick, slotsFor(pick, plateCount), plateCount + 1)

  // A few tries at a plate with different dishes; a meal with few choices may only have the one.
  const tryAnother = (current: BuiltPlate) => {
    for (let attempt = 0; attempt < TRY_ANOTHER_ATTEMPTS; attempt++) {
      const candidate = slotsFor(current.main, plateCount + attempt)
      if (!sameDishes(candidate, current.slots)) {
        showPlate(current.main, candidate, plateCount + attempt + 1)
        return
      }
    }
    setNothingNew(true)
  }

  // A past plate goes back on the plate as it was; Change main or a swap still work from there.
  const repeatPlate = (pastSlots: PlateSlot[]) => {
    onPlateChange({ slots: pastSlots, main: { kind: 'surprise' }, isRepeat: true, loggedEntryId: null })
    setSelectedGroup(null)
    setNothingNew(false)
    setSwappingIndex(null)
  }

  if (pickerCombos !== null) {
    const dishes = mainChoices(options, preferHalalMeat, favorites)
    return (
      <section className="plate" aria-label="Pick your main">
        <div className="plate-header">
          <h2 className="section-title">Pick your main</h2>
          <button type="button" className="small-button" onClick={() => setPickerCombos(null)}>
            Cancel
          </button>
        </div>
        <p className="plate-hint">Choose the dish you want most, and the rest of the plate is filled in around it.</p>
        <div className="swap-list">
          <button type="button" className="swap-choice surprise-choice" onClick={() => buildPlate({ kind: 'surprise' })}>
            <span className="dish-name">🎲 Surprise me</span>
            <span className="dish-detail">Let the app pick the whole plate</span>
          </button>
          {pickerCombos.map((combo) => (
            <button
              key={combo.stationName}
              type="button"
              className="swap-choice"
              onClick={() => buildPlate({ kind: 'combo', combo })}
            >
              <span className="dish-name">🛠 {combo.name}</span>
              <span className="dish-detail">
                {[combo.base, combo.protein, combo.topping, combo.sauce]
                  .flatMap((part) => (part ? [part.name] : []))
                  .join(' + ')}{' '}
                · {combo.stationName}
              </span>
            </button>
          ))}
          {dishes.map((option) => (
            <DishChoice
              key={option.item.name}
              option={option}
              isFavorite={favorites.has(option.item.name)}
              onPick={() => buildPlate({ kind: 'dish', option })}
            />
          ))}
        </div>
        {pickerCombos.length === 0 && dishes.length === 0 && (
          <p className="dish-detail">No main dishes you can eat at this meal. Surprise me still builds a plate.</p>
        )}
      </section>
    )
  }

  if (plate === null) {
    return (
      <section className="plate-start">
        <button type="button" className="build-plate-button" onClick={openMainPicker} disabled={options.length === 0}>
          <img src="/favicon.svg" alt="" className="build-plate-icon" />
          <span className="build-plate-text">
            <span className="build-plate-title">Build my plate</span>
            <span className="build-plate-subtitle">
              {options.length === 0
                ? 'No dishes are OK at this meal'
                : `Pick a main and the rest is filled in from ${options.length} dishes you can eat`}
            </span>
          </span>
          <span className="build-plate-arrow" aria-hidden="true">
            →
          </span>
        </button>
        {pastPlates.length > 0 && (
          <section className="repeat-plates" aria-label="Have it again">
            <h2 className="section-title">↻ Have it again</h2>
            <p className="plate-hint">Plates you rated 4★ or more that you can make here today.</p>
            <div className="swap-list">
              {pastPlates.map(({ entry, slots: pastSlots }) => (
                <button key={entry.id} type="button" className="swap-choice" onClick={() => repeatPlate(pastSlots)}>
                  <span className="dish-name">{pastSlots.map(dishLabel).join(' + ')}</span>
                  <span className="dish-detail">
                    Had it {shortDayLabel(entry.date)} at {findHall(entry.hall)?.shortName ?? entry.hall} ·{' '}
                    {plateTotals(pastSlots).proteinGrams} g protein
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </section>
    )
  }

  const { slots, loggedEntryId } = plate
  const grainInMain = grainIsInMain(slots)
  const slotsIn = (group: FoodGroup) => slots.filter((slot) => slot.group === group)
  const selectSection = (group: PlateGroup) => {
    setSelectedGroup(selectedGroup === group ? null : group)
    setSwappingIndex(null)
    setAddingDish(false)
  }
  // Any change to the dishes makes the plate loggable again.
  const changeSlots = (newSlots: PlateSlot[]) => {
    onPlateChange({ ...plate, slots: newSlots, loggedEntryId: null })
    setSwappingIndex(null)
    setAddingDish(false)
  }
  // A swapped-in dish comes from anywhere, so it is no longer part of the combo.
  const replaceSlot = (index: number, option: PlateOption) =>
    changeSlots(slots.map((slot, slotIndex) => (slotIndex === index ? { group: slot.group, option } : slot)))
  const addDish = (group: FoodGroup, option: PlateOption) => changeSlots([...slots, { group, option }])
  const removeSlot = (index: number) => changeSlots(slots.filter((_, slotIndex) => slotIndex !== index))
  // One serving is the default, so it's left unset, like on plates built before portions could be picked.
  const setServings = (index: number, servings: number) =>
    changeSlots(
      slots.map((slot, slotIndex) => {
        if (slotIndex !== index) return slot
        const { servings: _previous, ...rest } = slot
        return servings === 1 ? rest : { ...rest, servings }
      }),
    )
  const addLabel = selectedGroup === null ? undefined : ADD_DISH_LABEL[selectedGroup]
  const dishesToAdd = addingDish && selectedGroup !== null ? choicesInGroup(options, slots, selectedGroup, favorites) : []
  const undoLog = () => {
    if (loggedEntryId) onUndoLog(loggedEntryId)
    onPlateChange({ ...plate, loggedEntryId: null })
  }
  const totals = plateTotals(slots)
  const caloriesNote = caloriesLeftNote(dayTarget, totals.calories, loggedEntryId !== null)
  const proteinNote = proteinLeftNote(dayTarget, totals.proteinGrams, loggedEntryId !== null)
  const proteinMet = totals.proteinGrams >= proteinTargetGrams
  const comboLabel = slots.find((slot) => slot.combo)?.combo ?? null
  const comboParts = slots.filter((slot) => slot.combo === comboLabel).map((slot) => slot.option.item.name)
  // Sauces and desserts have no section on the circle; ones in a combo already show in its line.
  const extraNames = slots
    .filter((slot) => slot.group === 'extra' && !slot.combo)
    .map((slot) => slot.option.item.name)

  return (
    <section className="plate" aria-label="Suggested plate">
      <div className="plate-header">
        <h2 className="section-title">Your plate</h2>
        <button type="button" className="small-button" onClick={() => onPlateChange(null)}>
          Close
        </button>
      </div>
      <div className="plate-actions">
        <button type="button" className="small-button" onClick={openMainPicker}>
          Change main
        </button>
        <button type="button" className="small-button" onClick={() => tryAnother(plate)}>
          Try another
        </button>
      </div>
      {nothingNew && (
        <p className="plate-hint" role="status">
          No other dishes to try at this meal. Tap a section to see everything it could have.
        </p>
      )}

      <PlateCircle
        dishNamesIn={(group) => slotsIn(group).map(dishLabel)}
        selectedGroup={selectedGroup}
        onSelectGroup={selectSection}
        emptyTextFor={(group) => emptySectionText(options, slots, group)}
        tapHint="Tap to see or swap."
      />

      {/* Right under the circle, so a tapped section opens next to it, above the totals and "I ate this plate". */}
      {selectedGroup === null ? (
        <p className="plate-hint">Tap a section to see where to get it, swap it, or change how much.</p>
      ) : (
        <div ref={sectionDetailRef} className={`section-detail section-detail-${selectedGroup}`}>
          <h3>{GROUP_LABEL[selectedGroup]}</h3>
          {slotsIn(selectedGroup).length === 0 &&
            (selectedGroup === 'grain' && grainInMain ? (
              <p className="dish-detail">The grain is in your main, so no rice or bread is added.</p>
            ) : emptySectionText(options, slots, selectedGroup) === 'Not on this plate' ? (
              <p className="dish-detail">
                No {GROUP_LABEL[selectedGroup].toLowerCase()} on this plate{addLabel ? '. Add one below.' : '.'}
              </p>
            ) : (
              <p className="dish-detail">No OK {GROUP_LABEL[selectedGroup].toLowerCase()} served at this meal.</p>
            ))}
          <ul className="plate-list">
            {slots.map((slot, index) => {
              if (slot.group !== selectedGroup) return null
              const isSwapping = swappingIndex === index
              const choices = isSwapping ? swapChoices(options, slots, index, favorites) : []
              return (
                <li key={`${slot.group}-${index}`} className="plate-item">
                  <div className="plate-item-top">
                    <span className="dish-name">{slot.option.item.name}</span>
                    <div className="plate-item-buttons">
                      {ADD_DISH_LABEL[slot.group] && (
                        <button type="button" className="small-button" onClick={() => removeSlot(index)}>
                          Remove
                        </button>
                      )}
                      <button
                        type="button"
                        className="small-button"
                        aria-expanded={isSwapping}
                        onClick={() => {
                          setSwappingIndex(isSwapping ? null : index)
                          setAddingDish(false)
                        }}
                      >
                        {isSwapping ? 'Cancel' : 'Swap'}
                      </button>
                    </div>
                  </div>
                  <p className="dish-detail">
                    {nutritionLine(slot.option, slot.servings)} · at {slot.option.stations.join(' or ')}
                    {slot.combo && ` · part of ${slot.combo}`}
                  </p>
                  <ServingLine option={slot.option} />
                  <div className="portion-row">
                    <span className="portion-label" aria-hidden="true">
                      Servings
                    </span>
                    <SegmentedControl
                      label={`Servings of ${slot.option.item.name}`}
                      segments={SERVING_CHOICES.map((choice) => ({
                        value: String(choice),
                        label: servingsText(choice),
                      }))}
                      value={String(slot.servings ?? 1)}
                      onChange={(value) => setServings(index, Number(value))}
                    />
                  </div>
                  {isSwapping && (
                    <div className="swap-list">
                      {choices.length === 0 ? (
                        <p className="dish-detail">No other OK {GROUP_LABEL[slot.group].toLowerCase()} at this meal.</p>
                      ) : (
                        choices.map((choice) => (
                          <DishChoice
                            key={choice.item.name}
                            option={choice}
                            isFavorite={favorites.has(choice.item.name)}
                            onPick={() => replaceSlot(index, choice)}
                          />
                        ))
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {addLabel && (
            <>
              <button
                type="button"
                className="small-button add-dish-button"
                aria-expanded={addingDish}
                onClick={() => {
                  setAddingDish(!addingDish)
                  setSwappingIndex(null)
                }}
              >
                {addingDish ? 'Cancel' : `＋ ${addLabel}`}
              </button>
              {addingDish && (
                <div className="swap-list">
                  {dishesToAdd.length === 0 ? (
                    <p className="dish-detail">No other OK {GROUP_LABEL[selectedGroup].toLowerCase()} at this meal.</p>
                  ) : (
                    dishesToAdd.map((choice) => (
                      <DishChoice
                        key={choice.item.name}
                        option={choice}
                        isFavorite={favorites.has(choice.item.name)}
                        onPick={() => addDish(selectedGroup, choice)}
                      />
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {extraNames.length > 0 && (
        <p className="combo-line">
          <strong>Extras:</strong> {extraNames.join(', ')}
        </p>
      )}

      {comboLabel && (
        <p className="combo-line">
          <span aria-hidden="true">🛠 </span>
          <strong>{comboLabel}:</strong> {comboParts.join(' + ')}
        </p>
      )}

      <p className="plate-totals">
        <strong>{totals.calories}</strong> cal ·{' '}
        {caloriesNote !== null && `${caloriesNote} · `}
        {proteinTargetGrams === 0 ? (
          <strong>{totals.proteinGrams} g protein</strong>
        ) : (
          <strong className={proteinMet ? 'met' : 'short'}>
            {totals.proteinGrams} / {proteinTargetGrams} g protein {proteinMet ? '✓' : '(short)'}
          </strong>
        )}{' '}
        · {totals.carbsGrams} g carbs · {totals.fiberGrams} g fiber
      </p>
      {proteinNote && <p className="target-note">{proteinNote}</p>}
      {onSetGoals && (
        <p className="goals-prompt">
          The protein target is a default.{' '}
          <button type="button" className="link-button inline-link" onClick={onSetGoals}>
            Set your own goals →
          </button>
        </p>
      )}

      {loggedEntryId === null ? (
        <button
          type="button"
          className="ate-button"
          onClick={() => onPlateChange({ ...plate, loggedEntryId: onLogPlate(slots) })}
        >
          🍽️ I ate this plate
        </button>
      ) : (
        <p className="ate-confirmation" role="status">
          <span>✓ Logged to your meal log</span>
          <button type="button" className="link-button" onClick={undoLog}>
            Undo
          </button>
        </p>
      )}

    </section>
  )
}
