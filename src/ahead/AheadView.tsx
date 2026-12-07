import { useEffect, useMemo, useState } from 'react'
import { applyDiet, prefersHalalMeat, type DietProfile } from '../../shared/dietCheck.ts'
import { DINING_HALLS, type HallId, type HallMeal, type Meal } from '../../shared/menuTypes.ts'
import { daySegments, MEAL_SEGMENTS } from '../dateLabels.ts'
import type { MealChoice } from '../mealSchedule.ts'
import { fetchMenu } from '../menuApi.ts'
import { plateTotals } from '../plate/suggestPlate.ts'
import SegmentedControl from '../SegmentedControl.tsx'
import { bestHall, summarizeHall, type HallSummary } from './rankHalls.ts'

type HallResult =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; hallMeal: HallMeal }

interface AheadViewProps {
  today: string
  /** The day and meal being compared; kept by the app so they survive switching tabs. */
  choice: MealChoice
  onChoiceChange: (choice: MealChoice) => void
  profile: DietProfile
  favorites: Set<string>
  /** The plate's protein target for a given day and meal (it depends on what is already logged). */
  proteinTargetFor: (date: string, meal: Meal) => number
  onOpenHall: (hall: HallId, choice: MealChoice) => void
}

/** Compares every hall for one meal in the next few days, so you can decide where to eat ahead of time. */
export default function AheadView({
  today,
  choice,
  onChoiceChange,
  profile,
  favorites,
  proteinTargetFor,
  onOpenHall,
}: AheadViewProps) {
  const { date, meal } = choice
  const [retryCount, setRetryCount] = useState(0)
  // Each hall's result remembers which request it answers, so an old answer never shows for a new choice.
  const requestKey = `${date} ${meal} ${retryCount}`
  const [results, setResults] = useState<Partial<Record<HallId, { requestKey: string; result: HallResult }>>>({})

  useEffect(() => {
    const controller = new AbortController()
    for (const hall of DINING_HALLS) {
      const settle = (result: HallResult) =>
        setResults((current) => ({ ...current, [hall.id]: { requestKey, result } }))
      fetchMenu(hall.id, { date, meal }, controller.signal)
        .then((hallMeal) => settle({ status: 'loaded', hallMeal }))
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          settle({ status: 'error', message: error instanceof Error ? error.message : String(error) })
        })
    }
    return () => controller.abort()
  }, [date, meal, requestKey])

  const proteinTarget = proteinTargetFor(date, meal)
  const summaries = useMemo(() => {
    const byHall: Partial<Record<HallId, HallSummary>> = {}
    for (const hall of DINING_HALLS) {
      const entry = results[hall.id]
      if (entry?.requestKey !== requestKey || entry.result.status !== 'loaded') continue
      const menu = applyDiet(entry.result.hallMeal, profile)
      byHall[hall.id] = summarizeHall(
        menu,
        { preferHalalMeat: prefersHalalMeat(profile), proteinTargetGrams: proteinTarget, favorites },
        `${hall.id} ${date} ${meal}`,
      )
    }
    return byHall
  }, [results, requestKey, profile, favorites, proteinTarget, date, meal])

  const resultFor = (hall: HallId): HallResult => {
    const entry = results[hall]
    return entry?.requestKey === requestKey ? entry.result : { status: 'loading' }
  }
  const allSettled = DINING_HALLS.every((hall) => resultFor(hall.id).status !== 'loading')
  // Only crown a best hall once every hall has answered, so the star does not jump around while loading.
  const best = allSettled
    ? bestHall(
        DINING_HALLS.flatMap((hall) => {
          const summary = summaries[hall.id]
          return summary ? [{ id: hall.id, summary }] : []
        }),
      )
    : null

  return (
    <>
      <h1>Plan ahead</h1>
      <p className="subtitle">Pick a day and meal to compare every dining hall for your diet.</p>
      <SegmentedControl
        label="Day"
        segments={daySegments(today)}
        value={date}
        onChange={(picked) => onChoiceChange({ date: picked, meal })}
      />
      <SegmentedControl
        label="Meal"
        segments={MEAL_SEGMENTS}
        value={meal}
        onChange={(picked) => onChoiceChange({ date, meal: picked })}
      />
      {!allSettled && (
        <p className="plate-hint" role="status">
          Loading the halls… The first look at a meal can take 10–20 seconds; each hall appears as it's ready.
        </p>
      )}

      {DINING_HALLS.map((hall) => {
        const result = resultFor(hall.id)
        const summary = summaries[hall.id]
        const isBest = best === hall.id
        return (
          <article key={hall.id} className={`hall-card${isBest ? ' is-best' : ''}`}>
            <header className="hall-card-header">
              <h2 className="section-title">{hall.shortName}</h2>
              <span className="hall-card-name">{hall.name}</span>
              {isBest && <span className="best-badge">⭐ Best pick</span>}
            </header>

            {result.status === 'loading' && <p className="plate-hint">Loading…</p>}

            {result.status === 'error' && (
              <div className="status-error hall-card-error" role="alert">
                <p>Couldn't load {hall.shortName}: {result.message}</p>
                <button type="button" className="small-button" onClick={() => setRetryCount(retryCount + 1)}>
                  Try again
                </button>
              </div>
            )}

            {result.status === 'loaded' && result.hallMeal.stations.length === 0 && (
              <p className="plate-hint">No {meal.toLowerCase()} menu posted.</p>
            )}

            {summary && summary.okCount === 0 && result.status === 'loaded' && result.hallMeal.stations.length > 0 && (
              <p className="plate-hint">Nothing here fits your diet at this meal.</p>
            )}

            {summary && summary.okCount > 0 && (
              <HallDetails
                summary={summary}
                proteinTarget={proteinTarget}
                onOpen={() => onOpenHall(hall.id, { date, meal })}
              />
            )}
          </article>
        )
      })}
    </>
  )
}

interface HallDetailsProps {
  summary: HallSummary
  proteinTarget: number
  onOpen: () => void
}

function HallDetails({ summary, proteinTarget, onOpen }: HallDetailsProps) {
  const totals = plateTotals(summary.bestPlate)
  const combo = summary.bestPlate.find((slot) => slot.combo)?.combo
  const met = totals.proteinGrams >= proteinTarget
  return (
    <>
      <p className="hall-card-facts">
        ✓ {summary.okCount} dishes you can eat
        {summary.hasHalalMeat && ' · Halal meat'}
      </p>
      {summary.favoritesServed.length > 0 && (
        <p className="hall-card-favorites">★ {summary.favoritesServed.join(', ')}</p>
      )}
      <p className="hall-card-plate">
        <strong>Best plate:</strong> {combo && <>🛠 {combo}: </>}
        {summary.bestPlate.map((slot) => slot.option.item.name).join(' · ')}
      </p>
      <p className="dish-detail">
        {totals.calories} cal ·{' '}
        <span className={met ? 'met' : 'short'}>
          {totals.proteinGrams} / {proteinTarget} g protein {met ? '✓' : '(short)'}
        </span>
      </p>
      <button type="button" className="small-button hall-card-open" onClick={onOpen}>
        Open full menu →
      </button>
    </>
  )
}
