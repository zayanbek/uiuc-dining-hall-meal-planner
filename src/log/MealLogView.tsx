import { useEffect, useState } from 'react'
import {
  canRescaleCarbsAndFiber,
  chartsButtonStandsOut,
  dailyTotals,
  DAYS_NEEDED_FOR_CHARTS,
  entriesByDay,
  hasEnoughDaysForCharts,
  OUTSIDE,
  placeName,
  type DayTotals,
  type LogEntry,
  type LogMeal,
  type OutsideFood,
} from '../mealLog.ts'
import { SERVING_CHOICES, servingsText } from '../plate/suggestPlate.ts'
import type { MyRatings } from '../ratings.ts'
import { loadChartsLastSeen, loadShowCharts, saveChartsLastSeen, saveShowCharts } from '../savedSettings.ts'
import SegmentedControl from '../SegmentedControl.tsx'
import AddOutsideFood, { type AddedFood } from './AddOutsideFood.tsx'
import { formatNumber } from './chartScale.ts'
import LineChart, { type ChartPoint } from './LineChart.tsx'
import RatedDishesList from './RatedDishesList.tsx'
import StarRating from './StarRating.tsx'
import { todayTotalsLine } from './todayTotals.ts'
import { buildWeekRecap, isSunday, recapWeek } from './weekRecap.ts'
import WeekRecapSlides from './WeekRecapSlides.tsx'

type Range = '7' | '30'

/** Logged plates show the newest few days first, so a long log stays short. */
const RECENT_DAYS_SHOWN = 3

interface MealLogViewProps {
  entries: LogEntry[]
  today: string
  dailyProteinTarget: number
  /** Only drawn once personal goals are saved. */
  dailyCalorieTarget: number | null
  onDelete: (entryId: string) => void
  /** Changes how many servings of one dish in a logged plate were eaten. */
  onChangeServings: (entryId: string, dishIndex: number, servings: number) => void
  onGoToPlan: () => void
  myRatings: MyRatings
  onRate: (dishName: string, stars: number) => void
  /** Why the last rating didn't reach everyone's average, if it didn't. */
  ratingError: string | null
  /** The Settings switch for "Your week on a plate". */
  showWeekRecap: boolean
  /** Foods from outside the dining halls added before, newest first. */
  savedFoods: OutsideFood[]
  /** The meal outside food is added to unless the viewer picks another. */
  outsideFoodMeal: LogMeal
  /** Logs one serving of outside food to today; returns the new entry's id. */
  onAddOutsideFood: (food: OutsideFood, meal: LogMeal, typedIn: boolean) => string
  onForgetFood: (foodName: string) => void
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

const NUTRIENTS: { title: string; unit: string; pick: (day: DayTotals) => number | null }[] = [
  { title: 'Calories', unit: 'cal', pick: (day) => day.calories },
  { title: 'Protein (g)', unit: 'g protein', pick: (day) => day.proteinGrams },
  { title: 'Carbs (g)', unit: 'g carbs', pick: (day) => day.carbsGrams },
  { title: 'Fiber (g)', unit: 'g fiber', pick: (day) => day.fiberGrams },
]

function longDayLabel(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
}

/** The meal log: daily nutrient charts (hidden until the viewer opens them), then logged plates to rate or delete. */
export default function MealLogView({
  entries,
  today,
  dailyProteinTarget,
  dailyCalorieTarget,
  onDelete,
  onChangeServings,
  onGoToPlan,
  myRatings,
  onRate,
  ratingError,
  showWeekRecap,
  savedFoods,
  outsideFoodMeal,
  onAddOutsideFood,
  onForgetFood,
}: MealLogViewProps) {
  const [range, setRange] = useState<Range>('7')
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  // The logged dish whose portion is open for a quick edit.
  const [editing, setEditing] = useState<{ entryId: string; dishIndex: number } | null>(null)
  const [showOlderDays, setShowOlderDays] = useState(false)
  const [recapOpen, setRecapOpen] = useState(false)
  const [lastAddedFood, setLastAddedFood] = useState<AddedFood | null>(null)
  const [showCharts, setShowCharts] = useState(loadShowCharts)
  // Read once when the tab opens, so opening the charts today doesn't change the button mid-visit.
  const [chartsLastSeen] = useState(loadChartsLastSeen)
  const enoughDaysForCharts = hasEnoughDaysForCharts(entries)
  useEffect(() => {
    if (showCharts && enoughDaysForCharts) saveChartsLastSeen(today)
  }, [showCharts, enoughDaysForCharts, today])
  const changeShowCharts = (show: boolean) => {
    setShowCharts(show)
    saveShowCharts(show)
  }

  // Ratings outlive deleted plates, so the list shows even when the log is empty.
  const ratedList = <RatedDishesList myRatings={myRatings} />
  const addOutsideFood = (
    <AddOutsideFood
      savedFoods={savedFoods}
      defaultMeal={outsideFoodMeal}
      onAdd={onAddOutsideFood}
      onUndo={onDelete}
      onForget={onForgetFood}
      // Once that entry is deleted on Log, its "Added" note goes too.
      lastAdded={entries.some((entry) => entry.id === lastAddedFood?.entryId) ? lastAddedFood : null}
      onLastAddedChange={setLastAddedFood}
    />
  )

  if (entries.length === 0) {
    return (
      <>
        <section className="log-empty">
          <h1>Meal log</h1>
          <p className="subtitle">No meals logged yet.</p>
          <p className="plate-hint">
            On the Plan tab, tap <strong>Build my plate</strong>, then <strong>I ate this plate</strong>. Your plates
            show up here to rate, with charts of your daily calories and protein once you've logged a couple of days.
          </p>
          <button type="button" className="choice-button stacked-button" onClick={onGoToPlan}>
            Go to Plan
          </button>
          {addOutsideFood}
        </section>
        {ratedList}
      </>
    )
  }

  const days = dailyTotals(entries, today, Number(range))
  const mealsInRange = days.reduce((total, day) => total + day.mealsLogged, 0)
  const loggedDays = entriesByDay(entries)
  const shownDays = showOlderDays ? loggedDays : loggedDays.slice(0, RECENT_DAYS_SHOWN)
  const olderDayCount = loggedDays.length - shownDays.length
  // Sundays only; the development copy shows last week's any day, so it can be tried before Sunday.
  const recapToday = showWeekRecap && (isSunday(today) || import.meta.env.DEV)
  const recap = recapToday ? buildWeekRecap(entries, recapWeek(today), dailyProteinTarget, myRatings) : null
  const todayLine = todayTotalsLine(entries, today, dailyProteinTarget, dailyCalorieTarget)

  return (
    <>
      <h1>Meal log</h1>
      <p className="subtitle">Your daily totals and the plates you logged.</p>
      <section className="today-totals" aria-label="Today so far">
        <h2 className="today-totals-title">Today so far</h2>
        <p className="today-totals-numbers">
          <span>{todayLine.calories}</span>
          <span>{todayLine.protein}</span>
        </p>
      </section>
      {addOutsideFood}
      {recap && (
        <button type="button" className="build-plate-button week-recap-button" onClick={() => setRecapOpen(true)}>
          <span className="show-charts-icon" aria-hidden="true">
            🎁
          </span>
          <span className="build-plate-text">
            <span className="build-plate-title">Your week on a plate</span>
            <span className="build-plate-subtitle">
              {plural(recap.mealCount, 'meal')} from Monday to Sunday, in a few slides
            </span>
          </span>
          <span className="build-plate-arrow" aria-hidden="true">
            ›
          </span>
        </button>
      )}
      {recap && recapOpen && (
        <WeekRecapSlides recap={recap} dailyProteinTarget={dailyProteinTarget} onClose={() => setRecapOpen(false)} />
      )}
      {!enoughDaysForCharts ? (
        <p className="plate-hint">
          Charts of your daily calories, protein, carbs, and fiber appear once you've logged meals on{' '}
          {DAYS_NEEDED_FOR_CHARTS} different days.
        </p>
      ) : !showCharts ? (
        chartsButtonStandsOut(chartsLastSeen, today) ? (
          <button type="button" className="build-plate-button show-charts-button" onClick={() => changeShowCharts(true)}>
            <span className="show-charts-icon" aria-hidden="true">
              📈
            </span>
            <span className="build-plate-text">
              <span className="build-plate-title">Show charts</span>
              <span className="build-plate-subtitle">See your daily calories and protein over the last week</span>
            </span>
            <span className="build-plate-arrow" aria-hidden="true">
              →
            </span>
          </button>
        ) : (
          <button type="button" className="choice-button" onClick={() => changeShowCharts(true)}>
            📈 Show charts
          </button>
        )
      ) : (
        <section className="log-charts" aria-label="Daily charts">
          <div className="plate-header section-heading">
            <h2 className="section-title">Daily charts</h2>
            <button type="button" className="small-button" onClick={() => changeShowCharts(false)}>
              Hide charts
            </button>
          </div>
          <SegmentedControl
            label="Time range"
            segments={[
              { value: '7', label: 'Last 7 days' },
              { value: '30', label: 'Last 30 days' },
            ]}
            value={range}
            onChange={setRange}
          />
          <p className="summary">
            <strong>{mealsInRange}</strong> meal{mealsInRange === 1 ? '' : 's'} logged in the last {range} days. Days
            with nothing logged are left blank.
          </p>
          {NUTRIENTS.map(({ title, unit, pick }) => {
            const points: ChartPoint[] = days.map((day) => ({
              date: day.date,
              value: pick(day),
              mealsLogged: day.mealsLogged,
            }))
            const target = title.startsWith('Protein')
              ? { value: dailyProteinTarget, label: `Daily target ${dailyProteinTarget} g` }
              : title === 'Calories' && dailyCalorieTarget !== null
                ? { value: dailyCalorieTarget, label: `Daily target ${dailyCalorieTarget.toLocaleString()}` }
                : undefined
            return <LineChart key={title} title={title} unit={unit} points={points} target={target} />
          })}
        </section>
      )}
      <h2 className="section-title section-heading">Logged plates</h2>
      <p className="plate-hint">
        Tap the stars to rate what you ate. Everyone's average shows next to the dish on the Plan tab.
      </p>
      {ratingError && (
        <p className="status status-note" role="status">
          {ratingError}
        </p>
      )}
      {shownDays.map(({ date, entries: dayEntries }) => (
        <section key={date} className="station">
          <h3>{longDayLabel(date)}</h3>
          <ul>
            {dayEntries.map((entry) => (
              <li key={entry.id} className="dish log-entry">
                <div className="dish-top">
                  <span className="dish-name">
                    {entry.meal} · {placeName(entry.hall)}
                  </span>
                  {confirmingId === entry.id ? (
                    <span className="log-entry-actions">
                      <button type="button" className="small-button danger-button" onClick={() => onDelete(entry.id)}>
                        Delete
                      </button>
                      <button type="button" className="small-button" onClick={() => setConfirmingId(null)}>
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="small-button"
                      aria-label={`Delete ${entry.meal} on ${longDayLabel(date)}`}
                      onClick={() => setConfirmingId(entry.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p className="dish-detail">
                  {formatNumber(entry.totals.calories)} cal · {formatNumber(entry.totals.proteinGrams)} g protein ·{' '}
                  {formatNumber(entry.totals.carbsGrams)} g carbs · {formatNumber(entry.totals.fiberGrams)} g fiber
                </p>
                <ul className="rated-dishes">
                  {entry.dishes.map((dish, index) => {
                    const isEditing = editing?.entryId === entry.id && editing.dishIndex === index
                    return (
                      <li key={`${dish.name} ${index}`} className="rated-dish">
                        <span className="rated-dish-name">
                          {dish.name}
                          {dish.servings !== undefined && dish.servings !== 1 && ` ×${servingsText(dish.servings)}`}
                        </span>
                        <button
                          type="button"
                          className="link-button edit-portion-button"
                          aria-expanded={isEditing}
                          aria-label={isEditing ? `Done editing ${dish.name}` : `Edit how much ${dish.name} you ate`}
                          onClick={() => setEditing(isEditing ? null : { entryId: entry.id, dishIndex: index })}
                        >
                          {isEditing ? 'Done' : 'Edit'}
                        </button>
                        {/* Ratings feed everyone's average for dining hall dishes, so outside food isn't rated. */}
                        {entry.hall !== OUTSIDE && (
                          <StarRating
                            dishName={dish.name}
                            stars={myRatings[dish.name]}
                            onRate={(stars) => onRate(dish.name, stars)}
                          />
                        )}
                        {isEditing && (
                          <div className="log-portion-edit">
                            <div className="portion-row">
                              <span className="portion-label" aria-hidden="true">
                                Servings
                              </span>
                              <SegmentedControl
                                label={`Servings of ${dish.name}`}
                                segments={SERVING_CHOICES.map((choice) => ({
                                  value: String(choice),
                                  label: servingsText(choice),
                                }))}
                                value={String(dish.servings ?? 1)}
                                onChange={(value) => onChangeServings(entry.id, index, Number(value))}
                              />
                            </div>
                            {!canRescaleCarbsAndFiber(dish) && (
                              <p className="dish-detail">
                                Logged before portions could be changed, so only calories and protein update.
                              </p>
                            )}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {confirmingId === entry.id && (
                  <p className="dish-detail">
                    Delete this {entry.hall === OUTSIDE ? 'food' : 'plate'}? This can't be undone.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {olderDayCount > 0 && (
        <button type="button" className="choice-button stacked-button" onClick={() => setShowOlderDays(true)}>
          Show {olderDayCount} older day{olderDayCount === 1 ? '' : 's'}
        </button>
      )}
      {ratedList}
    </>
  )
}
