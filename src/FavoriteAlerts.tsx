import { useEffect, useState } from 'react'
import { applyDiet, type DietProfile } from '../shared/dietCheck.ts'
import { DINING_HALLS, findHall, type HallId, type HallMeal, type Meal } from '../shared/menuTypes.ts'
import { countFavoritesThatFit, findFavoriteAlerts, type FavoriteAlert } from './favoriteAlerts.ts'
import FavoritePopUp from './FavoritePopUp.tsx'
import type { MealChoice } from './mealSchedule.ts'
import { fetchMenu } from './menuApi.ts'

interface FavoriteAlertsProps {
  today: string
  /** Today's meals that haven't ended yet; only these are checked. */
  meals: Meal[]
  favorites: Set<string>
  profile: DietProfile
  /** The hall and meal open on the Plan tab, so its button shows as selected. */
  selected: { hall: HallId; choice: MealChoice }
  onOpen: (hall: HallId, meal: Meal) => void
  /** Whether the favorites may slide out beside Plan once one that fits the diet is found (see canPopUpFavorites). */
  popUpAllowed: boolean
  onPopUpShown: () => void
  onPopUpClose: () => void
  onTurnOffPopUps: () => void
}

interface Checked {
  /** Which load these results belong to; the first result of a new load replaces the old ones. */
  runId: string
  menus: HallMeal[]
  /** "PAR lunch" for each hall and meal that couldn't be loaded. */
  failed: string[]
  done: boolean
}

const VERDICT_NOTE = { ok: null, check: '? Check the ingredients for your diet', avoid: "✕ Doesn't fit your diet" } as const

/**
 * Where the viewer's favorite dishes are served today, across all four halls. Loads one meal at a time
 * (all halls at once), so it never asks EatSmart for more at once than the Ahead tab does.
 */
export default function FavoriteAlerts({
  today,
  meals,
  favorites,
  profile,
  selected,
  onOpen,
  popUpAllowed,
  onPopUpShown,
  onPopUpClose,
  onTurnOffPopUps,
}: FavoriteAlertsProps) {
  const [checked, setChecked] = useState<Checked>({ runId: '', menus: [], failed: [], done: false })
  const hasFavorites = favorites.size > 0
  const mealsKey = meals.join(',')

  useEffect(() => {
    if (!hasFavorites) return
    const controller = new AbortController()
    const mealsToCheck = mealsKey.split(',').filter(Boolean) as Meal[]
    const runId = crypto.randomUUID()
    const fresh: Checked = { runId, menus: [], failed: [], done: false }
    const sameRun = (current: Checked) => (current.runId === runId ? current : fresh)
    const checkAll = async () => {
      for (const meal of mealsToCheck) {
        const results = await Promise.allSettled(
          DINING_HALLS.map((hall) => fetchMenu(hall.id, { date: today, meal }, controller.signal)),
        )
        if (controller.signal.aborted) return
        const menus = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
        const failed = DINING_HALLS.filter((_, index) => results[index].status === 'rejected').map(
          (hall) => `${hall.shortName} ${meal.toLowerCase()}`,
        )
        setChecked((current) => {
          const run = sameRun(current)
          return { ...run, menus: [...run.menus, ...menus], failed: [...run.failed, ...failed] }
        })
      }
      setChecked((current) => ({ ...sameRun(current), done: true }))
    }
    void checkAll()
    return () => controller.abort()
  }, [today, mealsKey, hasFavorites])

  const alerts = findFavoriteAlerts(
    checked.menus.map((hallMeal) => applyDiet(hallMeal, profile)),
    favorites,
  )
  const popUpNow = hasFavorites && popUpAllowed && countFavoritesThatFit(alerts) > 0
  useEffect(() => {
    if (popUpNow) onPopUpShown()
  }, [popUpNow, onPopUpShown])

  if (!hasFavorites || meals.length === 0) return null
  // Nothing starred is on today: the card stays out of the way, unless a hall couldn't be checked.
  if (checked.done && alerts.length === 0 && checked.failed.length === 0) return null
  // A slide-out may still come: the card waits instead of showing "Checking…" and then vanishing under it.
  if (popUpAllowed && !popUpNow && !checked.done) return null

  // While the slide-out shows, it takes the card's place, so each favorite appears in one spot at a time.
  if (popUpNow) {
    return (
      <FavoritePopUp onClose={onPopUpClose} onTurnOff={onTurnOffPopUps}>
        <FavoriteAlertList
          alerts={alerts}
          today={today}
          selected={selected}
          onOpen={(hall, meal) => {
            onPopUpClose()
            onOpen(hall, meal)
          }}
        />
        {!checked.done && (
          <p className="plate-hint" role="status">
            Still checking later meals…
          </p>
        )}
        {checked.done && <FailedHallsNote failed={checked.failed} />}
      </FavoritePopUp>
    )
  }

  return (
    <section className="favorites-today favorite-alerts" aria-label="Your favorites today">
      <h2 className="section-title">★ Your favorites today</h2>
      {alerts.length === 0 && !checked.done && (
        <p className="plate-hint" role="status">
          Checking today's menus at every hall…
        </p>
      )}
      {alerts.length === 0 && checked.done && (
        <p className="plate-hint">None of your favorites are on the menus that loaded.</p>
      )}
      {alerts.length > 0 && <FavoriteAlertList alerts={alerts} today={today} selected={selected} onOpen={onOpen} />}
      {alerts.length > 0 && !checked.done && (
        <p className="plate-hint" role="status">
          Still checking later meals…
        </p>
      )}
      {checked.done && <FailedHallsNote failed={checked.failed} />}
    </section>
  )
}

/** Which halls and meals couldn't be loaded, so a missing favorite isn't taken to mean it isn't served. */
function FailedHallsNote({ failed }: { failed: string[] }) {
  if (failed.length === 0) return null
  return <p className="plate-hint">Couldn't check {failed.join(', ')}. Your favorites may be there too.</p>
}

interface FavoriteAlertListProps {
  alerts: FavoriteAlert[]
  today: string
  selected: { hall: HallId; choice: MealChoice }
  onOpen: (hall: HallId, meal: Meal) => void
}

/** Each favorite served today, with a button per hall and meal that opens it on Plan. */
function FavoriteAlertList({ alerts, today, selected, onOpen }: FavoriteAlertListProps) {
  return (
    <ul>
      {alerts.map(({ dishName, sightings }) => {
        const note = VERDICT_NOTE[sightings[0].verdict]
        return (
          <li key={dishName} className="favorite-alert">
            <span className="dish-name">{dishName}</span>
            {note && <span className="dish-detail">{note}</span>}
            <span className="favorite-alert-places">
              {sightings.map(({ hall, meal, stationName }) => {
                const isOpen = selected.hall === hall && selected.choice.date === today && selected.choice.meal === meal
                return (
                  <button
                    key={`${hall} ${meal}`}
                    type="button"
                    className="small-button"
                    aria-pressed={isOpen}
                    aria-label={`Open ${findHall(hall)?.name ?? hall} ${meal.toLowerCase()}, at ${stationName}`}
                    onClick={() => onOpen(hall, meal)}
                  >
                    {findHall(hall)?.shortName ?? hall} · {meal}
                  </button>
                )
              })}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
