// Remembers the hall and diet settings picked on this device. Storage can be unavailable
// (private browsing, blocked site data), so every access is allowed to fail quietly.

import { parseCustomRules } from '../shared/customRules.ts'
import { parseSavedPlans } from '../shared/savedPlans.ts'
import { DEFAULT_PROFILE, findDiet, type DietProfile } from '../shared/dietCheck.ts'
import { DINING_HALLS, findHall, type HallId } from '../shared/menuTypes.ts'

const HALL_KEY = 'selectedHall'
const PROFILE_KEY = 'dietProfile'
const SHOW_MACROS_KEY = 'showMyMealMacros'
// index.html reads this key too, to pick the colors before the page draws.
const THEME_KEY = 'theme'

export type Theme = 'light' | 'dark'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Not remembering is fine; the app still works for this visit.
  }
}

export function loadSavedHall(): HallId {
  return findHall(read(HALL_KEY))?.id ?? DINING_HALLS[0].id
}

export function saveHall(hall: HallId): void {
  write(HALL_KEY, hall)
}

/** The saved diet settings, or the defaults when nothing valid was saved. */
export function parseSavedProfile(saved: string | null): DietProfile {
  try {
    const parsed: unknown = JSON.parse(saved ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_PROFILE
    const { diet, glutenFree, lactoseIntolerant, custom, customBasedOn, plans, planId } = parsed as Record<
      string,
      unknown
    >
    const savedPlans = parseSavedPlans(plans)
    const basedOn = findDiet(typeof customBasedOn === 'string' ? customBasedOn : null)?.id
    return {
      diet: findDiet(typeof diet === 'string' ? diet : null)?.id ?? DEFAULT_PROFILE.diet,
      glutenFree: glutenFree === true,
      lactoseIntolerant: lactoseIntolerant === true,
      ...(custom !== undefined && { custom: parseCustomRules(custom) }),
      ...(basedOn !== undefined && basedOn !== 'custom' && { customBasedOn: basedOn }),
      ...(savedPlans.length > 0 && { plans: savedPlans }),
      ...(savedPlans.some((plan) => plan.id === planId) && { planId: planId as string }),
    }
  } catch {
    return DEFAULT_PROFILE
  }
}

export function loadSavedProfile(): DietProfile {
  return parseSavedProfile(read(PROFILE_KEY))
}

export function saveProfile(profile: DietProfile): void {
  write(PROFILE_KEY, JSON.stringify(profile))
}

const WELCOME_PENDING_KEY = 'welcomePending'

/**
 * Whether the welcome card should ask for a diet: on a first visit (no diet saved yet, and the card never
 * shown) and on every visit after until a diet is picked. The app saves the diet on every load, so the
 * missing diet alone would only catch the very first load.
 */
export function isWelcomePending(savedProfile: string | null, pendingFlag: string | null): boolean {
  return pendingFlag === 'true' || (pendingFlag === null && savedProfile === null)
}

/** Call before the diet is first saved; marks a first visit so the card survives a reload. */
export function loadWelcomePending(): boolean {
  const pending = isWelcomePending(read(PROFILE_KEY), read(WELCOME_PENDING_KEY))
  if (pending) write(WELCOME_PENDING_KEY, 'true')
  return pending
}

export function saveWelcomeDone(): void {
  write(WELCOME_PENDING_KEY, 'false')
}

const INSTALL_HINT_SHOWN_KEY = 'installHintShown'

/** Whether the "Add it to your home screen" card has already appeared on Plan; after that, only Settings has it. */
export function loadInstallHintShown(): boolean {
  return read(INSTALL_HINT_SHOWN_KEY) === 'true'
}

export function saveInstallHintShown(): void {
  write(INSTALL_HINT_SHOWN_KEY, 'true')
}

const SHOW_WEEK_RECAP_KEY = 'showWeekRecap'

/** Whether Sundays bring "Your week on a plate" to the Log tab; on unless turned off in Settings. */
export function loadShowWeekRecap(): boolean {
  return read(SHOW_WEEK_RECAP_KEY) !== 'false'
}

export function saveShowWeekRecap(show: boolean): void {
  write(SHOW_WEEK_RECAP_KEY, String(show))
}

const FAVORITE_POP_UPS_KEY = 'favoritePopUps'

/** Whether Plan slides out the favorites served today when the app opens; on unless turned off. */
export function loadFavoritePopUps(): boolean {
  return read(FAVORITE_POP_UPS_KEY) !== 'false'
}

export function saveFavoritePopUps(on: boolean): void {
  write(FAVORITE_POP_UPS_KEY, String(on))
}

/** Whether the "My meal" tray shows macros; on unless the viewer turned it off. */
export function loadShowMacros(): boolean {
  return read(SHOW_MACROS_KEY) !== 'false'
}

export function saveShowMacros(show: boolean): void {
  write(SHOW_MACROS_KEY, String(show))
}

const SHOW_CHARTS_KEY = 'showLogCharts'
const CHARTS_LAST_SEEN_KEY = 'logChartsLastSeen'

/** Whether the Log tab's charts are open; they start hidden so a new viewer sees their plates first. */
export function loadShowCharts(): boolean {
  return read(SHOW_CHARTS_KEY) === 'true'
}

export function saveShowCharts(show: boolean): void {
  write(SHOW_CHARTS_KEY, String(show))
}

/** The last day (YYYY-MM-DD) the viewer had the charts open, or null if never. */
export function loadChartsLastSeen(): string | null {
  const saved = read(CHARTS_LAST_SEEN_KEY)
  return saved !== null && /^\d{4}-\d{2}-\d{2}$/.test(saved) ? saved : null
}

export function saveChartsLastSeen(date: string): void {
  write(CHARTS_LAST_SEEN_KEY, date)
}

/** The light or dark colors the viewer picked, or null if they never picked (then the phone's setting is used). */
export function parseSavedTheme(saved: string | null): Theme | null {
  return saved === 'light' || saved === 'dark' ? saved : null
}

/** The colors the app opens with: the viewer's pick, or dark when they never picked (index.html does the same). */
export function startingTheme(saved: Theme | null): Theme {
  return saved ?? 'dark'
}

export function loadSavedTheme(): Theme | null {
  return parseSavedTheme(read(THEME_KEY))
}

export function saveTheme(theme: Theme): void {
  write(THEME_KEY, theme)
}
