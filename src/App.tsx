import { useEffect, useMemo, useState } from 'react'
import {
  applyDiet,
  dietLine,
  findDiet,
  prefersHalalMeat,
  switchDiet,
  type DietProfile,
} from '../shared/dietCheck.ts'
import { findHall, type HallId, type HallMeal, type Meal, type MenuItem } from '../shared/menuTypes.ts'
import type { RatingSummaries } from '../shared/ratingTypes.ts'
import { switchToPlan, withoutSavedDiets } from '../shared/savedPlans.ts'
import AheadView from './ahead/AheadView.tsx'
import { dayLabel, daySegments, MEAL_SEGMENTS, shortDayLabel } from './dateLabels.ts'
import { dietOptionValue, dietOptions, planIdFromOption } from './dietOptions.ts'
import { loadFavorites, saveFavorites, toggledFavorite } from './favorites.ts'
import FavoriteAlerts from './FavoriteAlerts.tsx'
import { backLabel, backPlaceFor, jumpFor, type FavoriteJump } from './favoriteJump.ts'
import { canPopUpFavorites, type FavoritePopUpState } from './favoriteAlerts.ts'
import { loadGoals, saveGoals, targetsFor, type Goals } from './goals/goals.ts'
import GoalsView from './goals/GoalsView.tsx'
import {
  changeServings,
  DAILY_PROTEIN_TARGET_GRAMS,
  loadMealLog,
  makeLogEntry,
  makeLogEntryFromDishes,
  makeOutsideFoodEntry,
  saveMealLog,
  type LogEntry,
  type LogMeal,
  type OutsideFood,
} from './mealLog.ts'
import { canAddToHomeScreen, currentDevice, shouldShowInstallHint } from './installHint.ts'
import InstallHintCard from './InstallHintCard.tsx'
import { clockAt, clockOnReturn, nextMeal, toDateString, type MealChoice } from './mealSchedule.ts'
import { fetchMenu } from './menuApi.ts'
import MenuView from './MenuView.tsx'
import { plateTargetFor } from './plate/dayTarget.ts'
import { loggedEntryFor, type LoggedMyMeal } from './plate/loggedMyMeal.ts'
import MyMealTray from './plate/MyMealTray.tsx'
import { PROTEIN_TARGET_GRAMS, type PlateSlot } from './plate/suggestPlate.ts'
import { plateFor, type SavedPlate } from './plate/savedPlate.ts'
import PlateBuilder from './PlateBuilder.tsx'
import { fetchRatingSummaries, loadMyRatings, saveMyRatings, submitRating, type MyRatings } from './ratings.ts'
import { loadSavedMenu, menuChangeNote, menuChanges, saveMenu } from './savedMenus.ts'
import SegmentedControl from './SegmentedControl.tsx'
import SettingsView from './SettingsView.tsx'
import SlideOut from './SlideOut.tsx'
import {
  loadSavedHall,
  loadInstallHintShown,
  loadSavedProfile,
  loadShowMacros,
  loadFavoritePopUps,
  loadShowWeekRecap,
  loadWelcomePending,
  saveHall,
  saveInstallHintShown,
  saveProfile,
  saveShowMacros,
  saveFavoritePopUps,
  saveShowWeekRecap,
  saveWelcomeDone,
} from './savedSettings.ts'
import MealLogView from './log/MealLogView.tsx'
import { forgetFood, loadSavedFoods, mealForOutsideFood, rememberFood, saveSavedFoods } from './log/outsideFood.ts'
import { buildWeekRecap, recapWeek } from './log/weekRecap.ts'
import { useTheme } from './theme.ts'
import type { Tab, View } from './tabs.ts'
import SourceCodeLink from './SourceCodeLink.tsx'
import TopBar from './TopBar.tsx'
import TutorialView from './TutorialView.tsx'
import WelcomeCard from './WelcomeCard.tsx'

/** Shown above a menu that was first drawn from this phone's saved copy, once the fresh one is checked. */
type MenuNote = { kind: 'updated'; text: string } | { kind: 'not checked' }
type LoadResult =
  | { status: 'error'; message: string }
  | { status: 'loaded'; hallMeal: HallMeal; note: MenuNote | null }
type LoadState = { status: 'loading' } | LoadResult

export default function App() {
  // Today, and its meals that haven't ended (for the favorites card), read again whenever the app comes back.
  const [clock, setClock] = useState(() => clockAt(new Date()))
  const { today, mealsLeft } = clock
  const [view, setView] = useState<View>('plan')
  // Where Settings' Back button returns to: the tab that was open when the gear was tapped.
  const [viewBeforeSettings, setViewBeforeSettings] = useState<Tab>('plan')
  // Kept here, not in the card, so leaving Plan for another tab and coming back doesn't pop it up again.
  const [favoritePopUpState, setFavoritePopUpState] = useState<FavoritePopUpState>('not shown')
  // Every tab opens at its top; otherwise it keeps the last tab's scroll and starts partway down.
  // Set when "Build your own" is picked outside Settings, so Settings opens scrolled to the builder.
  const [scrollToBuilder, setScrollToBuilder] = useState(false)
  const changeView = (picked: View) => {
    setScrollToBuilder(false)
    if (picked === 'settings' && view !== 'settings' && view !== 'tutorial') setViewBeforeSettings(view)
    // Leaving Plan with the slide-out open counts as closing it, so coming back shows the ★ card instead.
    if (picked !== 'plan') setFavoritePopUpState((state) => (state === 'open' ? 'closed' : state))
    setView(picked)
    window.scrollTo(0, 0)
  }
  const [theme, toggleTheme] = useTheme()
  const [hall, setHall] = useState<HallId>(loadSavedHall)
  // Read before the diet is first saved below, which would make every visit look like a return visit.
  const [welcomePending, setWelcomePending] = useState(loadWelcomePending)
  const [profile, setProfile] = useState<DietProfile>(loadSavedProfile)
  const [device] = useState(currentDevice)
  const [showInstallHint, setShowInstallHint] = useState(() =>
    shouldShowInstallHint(device, loadInstallHintShown()),
  )
  // The card stays for the visit it first appears on; from the next visit, only Settings has the steps.
  const installHintVisible = showInstallHint && !welcomePending
  useEffect(() => {
    if (installHintVisible) saveInstallHintShown()
  }, [installHintVisible])
  const [favorites, setFavorites] = useState<Set<string>>(loadFavorites)
  const [mealLog, setMealLog] = useState<LogEntry[]>(loadMealLog)
  const [goals, setGoals] = useState<Goals | null>(loadGoals)
  // Personal targets once goals are saved; otherwise the defaults of 30 g of protein per plate.
  const targets = goals ? targetsFor(goals) : null
  const dailyProteinTarget = targets?.dailyProteinGrams ?? DAILY_PROTEIN_TARGET_GRAMS
  // The week Settings can replay any day: the latest Monday–Sunday that has ended, or ends today.
  const latestWeek = recapWeek(today)
  const [choice, setChoice] = useState<MealChoice>(() => nextMeal(new Date()))
  const [aheadChoice, setAheadChoice] = useState<MealChoice>(choice)
  // A plate aims for what is left of that day's protein after the other meals already logged.
  const plateTargetOn = (date: string, meal: Meal) =>
    plateTargetFor(mealLog, date, meal, {
      dailyProteinGrams: dailyProteinTarget,
      perPlateProteinGrams: targets?.perMealProteinGrams ?? PROTEIN_TARGET_GRAMS,
      dailyCalories: targets?.dailyCalories ?? null,
    }, date === today ? null : shortDayLabel(date))
  const plateTarget = plateTargetOn(choice.date, choice.meal)
  const [showAvoided, setShowAvoided] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  // Each result remembers which request it answers; a result for any other request means "still loading".
  const requestKey = `${hall} ${choice.date} ${choice.meal} ${retryCount}`
  const [result, setResult] = useState<{ requestKey: string; result: LoadResult } | null>(null)
  // This phone's saved copy of the meal, read once per request; it is shown until the fresh copy is checked.
  const savedMenu = useMemo(() => loadSavedMenu(hall, choice.date, choice.meal), [hall, choice.date, choice.meal])
  const loadState: LoadState =
    result?.requestKey === requestKey
      ? result.result
      : savedMenu
        ? { status: 'loaded', hallMeal: savedMenu, note: null }
        : { status: 'loading' }
  // The viewer's own meal belongs to one hall, day, and meal; switching any of them starts it over.
  const myMealKey = `${hall} ${choice.date} ${choice.meal}`
  const [myMeal, setMyMeal] = useState<{ key: string; dishNames: string[] }>({ key: myMealKey, dishNames: [] })
  const myMealDishNames = myMeal.key === myMealKey ? myMeal.dishNames : []
  // Kept here, like the plate, so My meal still says "Logged" after a visit to another tab.
  const [loggedMyMeal, setLoggedMyMeal] = useState<LoggedMyMeal | null>(null)
  // Kept here so a built (and logged) plate is still on Plan after a visit to another tab; a different hall, day,
  // meal, or diet starts a fresh one.
  const plateKey = `${myMealKey} ${JSON.stringify(profile)}`
  const [savedPlate, setSavedPlate] = useState<SavedPlate | null>(null)
  const [showMacros, setShowMacros] = useState(loadShowMacros)
  const [showWeekRecap, setShowWeekRecap] = useState(loadShowWeekRecap)
  const [favoritePopUps, setFavoritePopUps] = useState(loadFavoritePopUps)
  const changeFavoritePopUps = (on: boolean) => {
    setFavoritePopUps(on)
    saveFavoritePopUps(on)
  }
  const [myRatings, setMyRatings] = useState<MyRatings>(loadMyRatings)
  const [ratingSummaries, setRatingSummaries] = useState<RatingSummaries>({})
  const [ratingError, setRatingError] = useState<string | null>(null)

  // Everyone's ratings load once; if they can't, dishes still show the viewer's own ratings.
  useEffect(() => {
    const controller = new AbortController()
    fetchRatingSummaries(controller.signal)
      .then(setRatingSummaries)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn("Couldn't load everyone's ratings:", error)
      })
    return () => controller.abort()
  }, [])
  useEffect(() => saveMyRatings(myRatings), [myRatings])
  // The viewer's rating shows at once and is saved on the device; everyone's average updates when the server answers.
  const rateDish = (dishName: string, stars: number) => {
    setMyRatings((current) => ({ ...current, [dishName]: stars }))
    setRatingError(null)
    submitRating(dishName, stars)
      .then((summary) => setRatingSummaries((current) => ({ ...current, [dishName]: summary })))
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error)
        setRatingError(`Your rating is saved on this phone, but couldn't be shared with everyone: ${message}`)
      })
  }

  // A menu saved on this phone shows at once; the fresh copy loads behind it and replaces it if anything changed.
  useEffect(() => {
    const controller = new AbortController()
    const saved = savedMenu
    fetchMenu(hall, choice, controller.signal)
      .then((fresh) => {
        saveMenu(fresh, toDateString(new Date()))
        const changes = saved ? menuChanges(saved, fresh) : null
        if (saved && !changes) return
        const note: MenuNote | null = changes ? { kind: 'updated', text: menuChangeNote(changes) } : null
        setResult({ requestKey, result: { status: 'loaded', hallMeal: fresh, note } })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (saved) {
          setResult({ requestKey, result: { status: 'loaded', hallMeal: saved, note: { kind: 'not checked' } } })
          return
        }
        const message = error instanceof Error ? error.message : String(error)
        setResult({ requestKey, result: { status: 'error', message } })
      })
    return () => controller.abort()
  }, [hall, choice, requestKey, savedMenu])
  const dismissMenuNote = () => {
    if (result?.result.status === 'loaded') setResult({ ...result, result: { ...result.result, note: null } })
  }

  const hallName = findHall(hall)?.shortName ?? hall
  // Set when a favorite's button switches the menu; picking a hall, day, or meal yourself forgets it.
  const [favoriteJump, setFavoriteJump] = useState<FavoriteJump | null>(null)
  // A home-screen app left open overnight is resumed, not restarted, so the clock is checked when it comes back
  // to the screen, and each minute while it stays there. A new day starts Plan over, like a fresh launch.
  useEffect(() => {
    const checkClock = () => {
      if (document.visibilityState !== 'visible') return
      const now = new Date()
      const { clock: latest, newDay } = clockOnReturn(clock, now)
      if (latest === clock) return
      setClock(latest)
      if (newDay) {
        setChoice(nextMeal(now))
        setFavoriteJump(null)
        setFavoritePopUpState('not shown')
      }
    }
    document.addEventListener('visibilitychange', checkClock)
    const everyMinute = setInterval(checkClock, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', checkClock)
      clearInterval(everyMinute)
    }
  }, [clock])
  const backPlace = backPlaceFor(favoriteJump, { hall, choice })
  const pickHall = (picked: HallId) => {
    setFavoriteJump(null)
    setHall(picked)
    saveHall(picked)
  }
  // Each change applies to the latest settings, even if two changes happen before the page redraws.
  const changeProfile = (changes: Partial<DietProfile>) => setProfile((current) => ({ ...current, ...changes }))
  useEffect(() => saveProfile(profile), [profile])
  const openBuilder = () => {
    changeView('settings')
    setScrollToBuilder(true)
  }
  // "Build your own" can only be built in Settings, so picking it anywhere else opens Settings with it grown open.
  // Picking a listed diet here means its default, even after it was personalized.
  const pickDietOption = (id: string) => {
    // A first-time visitor who picks from the top bar has made their choice, so the welcome card is done too.
    if (welcomePending) {
      setWelcomePending(false)
      saveWelcomeDone()
    }
    if (id === dietOptionValue(profile)) return
    const plan = profile.plans?.find((saved) => saved.id === planIdFromOption(id))
    if (plan) {
      changeProfile(switchToPlan(plan))
      return
    }
    const diet = findDiet(id)?.id
    if (!diet) return
    changeProfile(switchDiet(profile, diet))
    if (diet === 'custom') openBuilder()
  }
  const startFromWelcome = (picked: DietProfile) => {
    // Merged, so rules already built in Settings survive the welcome card's Start.
    changeProfile(picked)
    setWelcomePending(false)
    saveWelcomeDone()
    if (picked.diet === 'custom') openBuilder()
  }
  const toggleFavorite = (dishName: string) => setFavorites((current) => toggledFavorite(current, dishName))
  useEffect(() => saveFavorites(favorites), [favorites])
  const logPlate = (slots: PlateSlot[]) => {
    const entry = makeLogEntry(choice.date, choice.meal, hall, slots, crypto.randomUUID())
    setMealLog((current) => [...current, entry])
    return entry.id
  }
  const removeLogEntry = (entryId: string) => setMealLog((current) => current.filter((entry) => entry.id !== entryId))
  const changeLoggedServings = (entryId: string, dishIndex: number, servings: number) =>
    setMealLog((current) =>
      current.map((entry) => (entry.id === entryId ? changeServings(entry, dishIndex, servings) : entry)),
    )
  useEffect(() => saveMealLog(mealLog), [mealLog])
  const [savedFoods, setSavedFoods] = useState<OutsideFood[]>(loadSavedFoods)
  useEffect(() => saveSavedFoods(savedFoods), [savedFoods])
  // Outside food always goes on today; a food typed in is saved to add again with one tap.
  const addOutsideFood = (food: OutsideFood, meal: LogMeal, typedIn: boolean) => {
    const entry = makeOutsideFoodEntry(today, meal, food, crypto.randomUUID())
    setMealLog((current) => [...current, entry])
    if (typedIn) setSavedFoods((current) => rememberFood(current, food))
    return entry.id
  }
  // From Settings. The hall, light/dark choice, and diet stay, but saved plans and personalized rules are erased;
  // the effects above save the emptied lists.
  const clearMyData = () => {
    setProfile(withoutSavedDiets)
    setMealLog([])
    setSavedFoods([])
    setFavorites(new Set())
    setMyRatings({})
    setGoals(null)
    saveGoals(null)
  }
  // Applying the diet happens on the page, so changing it is instant: no new request to the server.
  const loadedMeal = loadState.status === 'loaded' ? loadState.hallMeal : null
  const menu = useMemo(() => (loadedMeal ? applyDiet(loadedMeal, profile) : null), [loadedMeal, profile])
  const shownDiet = dietLine(profile)
  // Looked up in the current menu, so a dish the diet now rules out drops out of the meal.
  const myMealItems = myMealDishNames.flatMap((name) => {
    const item = menu?.stations.flatMap((station) => station.items).find((dish) => dish.name === name)
    return item && item.verdict !== 'avoid' ? [item] : []
  })
  const toggleMyMeal = (item: MenuItem) => {
    const others = myMealDishNames.filter((name) => name !== item.name)
    const dishNames = others.length < myMealDishNames.length ? others : [...myMealDishNames, item.name]
    setMyMeal({ key: myMealKey, dishNames })
  }
  const myMealItemNames = myMealItems.map((item) => item.name)
  const myMealLoggedEntryId = loggedEntryFor(loggedMyMeal, myMealItemNames, mealLog)
  const logMyMeal = () => {
    const entry = makeLogEntryFromDishes(choice.date, choice.meal, hall, myMealItems, crypto.randomUUID())
    setMealLog((current) => [...current, entry])
    setLoggedMyMeal({ entryId: entry.id, dishNames: myMealItemNames })
  }

  return (
    <>
      <TopBar
        view={view}
        onViewChange={changeView}
        hall={hall}
        onHallChange={pickHall}
        dietOptions={dietOptions(profile)}
        dietValue={dietOptionValue(profile)}
        // Until a first-time visitor picks on the welcome card, no diet is shown as picked for them.
        dietPlaceholder={welcomePending ? 'Select a diet' : undefined}
        onDietChange={pickDietOption}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <main className="app">
        {view === 'settings' ? (
          <>
            <SettingsView
              theme={theme}
              onThemeChange={(picked) => {
                if (picked !== theme) toggleTheme()
              }}
              profile={profile}
              onProfileChange={changeProfile}
              onClearData={clearMyData}
              onOpenTutorial={() => changeView('tutorial')}
              showWeekRecap={showWeekRecap}
              latestWeek={latestWeek}
              latestRecap={buildWeekRecap(mealLog, latestWeek, dailyProteinTarget, myRatings)}
              dailyProteinTarget={dailyProteinTarget}
              onShowWeekRecapChange={(show) => {
                setShowWeekRecap(show)
                saveShowWeekRecap(show)
              }}
              favoritePopUps={favoritePopUps}
              onFavoritePopUpsChange={changeFavoritePopUps}
              showHomeScreenSteps={canAddToHomeScreen(device)}
              onBack={() => changeView(viewBeforeSettings)}
              scrollToBuilder={scrollToBuilder}
            />
          </>
        ) : view === 'tutorial' ? (
          <>
            <TutorialView onOpenTab={changeView} onBack={() => changeView('settings')} />
          </>
        ) : view === 'goals' ? (
          <>
            <GoalsView
              savedGoals={goals}
              onSave={(changed) => {
                setGoals(changed)
                saveGoals(changed)
              }}
            />
          </>
        ) : view === 'ahead' ? (
          <>
            <AheadView
              today={today}
              choice={aheadChoice}
              onChoiceChange={setAheadChoice}
              profile={profile}
              favorites={favorites}
              proteinTargetFor={(date, meal) => plateTargetOn(date, meal).proteinGrams}
              onOpenHall={(picked, pickedChoice) => {
                pickHall(picked)
                setChoice(pickedChoice)
                changeView('plan')
              }}
            />
          </>
        ) : view === 'log' ? (
          <>
            <MealLogView
              entries={mealLog}
              today={today}
              dailyProteinTarget={dailyProteinTarget}
              dailyCalorieTarget={targets?.dailyCalories ?? null}
              onDelete={removeLogEntry}
              onChangeServings={changeLoggedServings}
              onGoToPlan={() => changeView('plan')}
              myRatings={myRatings}
              onRate={rateDish}
              ratingError={ratingError}
              showWeekRecap={showWeekRecap}
              savedFoods={savedFoods}
              outsideFoodMeal={mealForOutsideFood(mealsLeft)}
              onAddOutsideFood={addOutsideFood}
              onForgetFood={(foodName) => setSavedFoods((current) => forgetFood(current, foodName))}
            />
          </>
        ) : (
          <>
            {welcomePending && <WelcomeCard onStart={startFromWelcome} />}
            {/* One card at a time: a first visit picks a diet before hearing about the home screen. */}
            {installHintVisible && <InstallHintCard onDismiss={() => setShowInstallHint(false)} />}
            {backPlace && (
              <button
                type="button"
                className="small-button jump-back"
                onClick={() => {
                  pickHall(backPlace.hall)
                  setChoice(backPlace.choice)
                }}
              >
                ← Back to {backLabel(backPlace, { hall, choice })}
              </button>
            )}
            <FavoriteAlerts
              today={today}
              meals={mealsLeft}
              favorites={favorites}
              profile={profile}
              selected={{ hall, choice }}
              onOpen={(picked, meal) => {
                const opened = { hall: picked, choice: { date: today, meal } }
                pickHall(picked)
                setChoice(opened.choice)
                setFavoriteJump(jumpFor({ hall, choice }, opened))
              }}
              popUpAllowed={canPopUpFavorites({
                popUpsOn: favoritePopUps,
                popUpState: favoritePopUpState,
                welcomePending,
              })}
              onPopUpShown={() => setFavoritePopUpState((state) => (state === 'not shown' ? 'open' : state))}
              onPopUpClose={() => setFavoritePopUpState('closed')}
              onTurnOffPopUps={() => {
                setFavoritePopUpState('closed')
                changeFavoritePopUps(false)
              }}
            />
            <header className="app-header">
              <h1>Dining Hall Meal Planner</h1>
              <p className="subtitle">
                <strong>{shownDiet.name}</strong> · {shownDiet.details}
              </p>
              <SegmentedControl
                label="Day"
                segments={daySegments(today)}
                value={choice.date}
                onChange={(date) => {
                  setFavoriteJump(null)
                  setChoice({ ...choice, date })
                }}
              />
              <SegmentedControl
                label="Meal"
                segments={MEAL_SEGMENTS}
                value={choice.meal}
                onChange={(meal) => {
                  setFavoriteJump(null)
                  setChoice({ ...choice, meal })
                }}
              />
              <h2 className="meal-title">
                {hallName} {choice.meal} · {dayLabel(choice.date)}
              </h2>
            </header>

            {loadState.status === 'loading' && (
              <p className="status" role="status">
                Loading {hallName}'s {choice.meal.toLowerCase()} menu and checking every dish's ingredients…
                The first load of a meal can take 10–20 seconds.
              </p>
            )}

            {/* Waits while the favorites slide-out is open, so the two never cover each other. */}
            {loadState.status === 'loaded' && loadState.note && favoritePopUpState !== 'open' && (
              <SlideOut
                title={loadState.note.kind === 'updated' ? 'Menu updated' : "Couldn't check for menu changes"}
                onClose={dismissMenuNote}
                actions={
                  <button type="button" className="choice-button" onClick={dismissMenuNote}>
                    OK
                  </button>
                }
              >
                <p className="slide-out-text" role="status">
                  {loadState.note.kind === 'updated'
                    ? `${hallName}'s ${choice.meal.toLowerCase()} on ${dayLabel(choice.date)} changed since you last opened it. ${loadState.note.text}`
                    : 'This is the copy saved on your phone, so it may be out of date.'}
                </p>
              </SlideOut>
            )}

            {loadState.status === 'error' && (
              <div className="status status-error" role="alert">
                <p>Couldn't load the menu: {loadState.message}</p>
                <p>Check your connection, or the menu site may be down for a moment.</p>
                <button type="button" className="choice-button" onClick={() => setRetryCount(retryCount + 1)}>
                  Try again
                </button>
              </div>
            )}

            {menu &&
              (menu.stations.length === 0 ? (
                <p className="status">
                  {hallName} has no {choice.meal.toLowerCase()} menu posted for {dayLabel(choice.date)}.
                  Try another meal or day.
                </p>
              ) : (
                <>
                  {/* A new key starts the plate over when the meal or diet changes
                      (some dishes may no longer be OK). */}
                  {myMealItems.length > 0 && (
                    <MyMealTray
                      items={myMealItems}
                      showMacros={showMacros}
                      onShowMacrosChange={(show) => {
                        setShowMacros(show)
                        saveShowMacros(show)
                      }}
                      onRemove={toggleMyMeal}
                      onClear={() => setMyMeal({ key: myMealKey, dishNames: [] })}
                      loggedEntryId={myMealLoggedEntryId}
                      onLog={logMyMeal}
                      onUndoLog={removeLogEntry}
                    />
                  )}
                  <PlateBuilder
                    key={`${requestKey} ${JSON.stringify(profile)}`}
                    menu={menu}
                    preferHalalMeat={prefersHalalMeat(profile)}
                    proteinTargetGrams={plateTarget.proteinGrams}
                    dayTarget={plateTarget}
                    onSetGoals={goals ? null : () => changeView('goals')}
                    favorites={favorites}
                    mealLog={mealLog}
                    myRatings={myRatings}
                    onLogPlate={logPlate}
                    onUndoLog={removeLogEntry}
                    plate={plateFor(savedPlate, plateKey, mealLog)}
                    onPlateChange={(plate) => setSavedPlate(plate && { key: plateKey, plate })}
                  />
                  <MenuView
                    menu={menu}
                    showAvoided={showAvoided}
                    onToggleAvoided={setShowAvoided}
                    favorites={favorites}
                    onToggleFavorite={toggleFavorite}
                    myMealNames={new Set(myMealItems.map((item) => item.name))}
                    onToggleMyMeal={toggleMyMeal}
                    myRatings={myRatings}
                    ratingSummaries={ratingSummaries}
                  />
                </>
              ))}

            <footer className="footnote">
              Based on EatSmart's labels and ingredient lists. A keyword check can miss things, so ask dining staff
              when you're unsure.
            </footer>
          </>
        )}
        <SourceCodeLink />
      </main>
    </>
  )
}
