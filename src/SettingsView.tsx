import { useState } from 'react'
import type { DietProfile } from '../shared/dietCheck.ts'
import ClearDataDialog from './ClearDataDialog.tsx'
import DietList from './DietList.tsx'
import { InstallSteps } from './InstallHintCard.tsx'
import { weekLabel, type RecapWeek, type WeekRecap } from './log/weekRecap.ts'
import WeekRecapSlides from './log/WeekRecapSlides.tsx'
import type { Theme } from './savedSettings.ts'
import SegmentedControl from './SegmentedControl.tsx'

interface SettingsViewProps {
  theme: Theme
  onThemeChange: (theme: Theme) => void
  profile: DietProfile
  onProfileChange: (changes: Partial<DietProfile>) => void
  /** Erases the meal log, favorites, ratings, and goals saved on this device. */
  onClearData: () => void
  onOpenTutorial: () => void
  showWeekRecap: boolean
  onShowWeekRecapChange: (show: boolean) => void
  favoritePopUps: boolean
  onFavoritePopUpsChange: (on: boolean) => void
  /** The most recent Monday–Sunday that has ended (or ends today), and its recap if anything was logged. */
  latestWeek: RecapWeek
  latestRecap: WeekRecap | null
  dailyProteinTarget: number
  /** On an iPhone or iPad browser tab, where the Share menu can add the app to the home screen. */
  showHomeScreenSteps: boolean
  onBack: () => void
  /** Scroll to the picked diet's builder, after Build your own was picked in the top bar or welcome card. */
  scrollToBuilder: boolean
}

const THEME_SEGMENTS: { value: Theme; label: string; icon: string }[] = [
  { value: 'light', label: 'Light', icon: '☀️' },
  { value: 'dark', label: 'Dark', icon: '🌙' },
]

/** Opened from the ⚙️ in the top bar: appearance, diet, and erasing what this device has saved. */
export default function SettingsView({
  theme,
  onThemeChange,
  profile,
  onProfileChange,
  onClearData,
  onOpenTutorial,
  showWeekRecap,
  onShowWeekRecapChange,
  favoritePopUps,
  onFavoritePopUpsChange,
  latestWeek,
  latestRecap,
  dailyProteinTarget,
  showHomeScreenSteps,
  onBack,
  scrollToBuilder,
}: SettingsViewProps) {
  // Erasing asks first; once done, a note says so until the viewer leaves the page.
  const [clearStep, setClearStep] = useState<'idle' | 'confirming' | 'cleared'>('idle')
  const [recapOpen, setRecapOpen] = useState(false)

  return (
    <>
      <div className="settings-header">
        <h1>Settings</h1>
        <button type="button" className="small-button" onClick={onBack}>
          ← Back
        </button>
      </div>
      <p className="subtitle">Saved on this device.</p>

      <h2 className="section-title section-heading">Appearance</h2>
      <SegmentedControl label="Appearance" segments={THEME_SEGMENTS} value={theme} onChange={onThemeChange} />

      <h2 className="section-title section-heading">Diet</h2>
      <p className="plate-hint">Every dish on the menu is checked against this.</p>
      <DietList profile={profile} onProfileChange={onProfileChange} scrollToPicked={scrollToBuilder} />

      <h2 className="section-title section-heading">Favorites</h2>
      <label className="toggle">
        <input
          type="checkbox"
          checked={favoritePopUps}
          onChange={(event) => onFavoritePopUpsChange(event.target.checked)}
        />
        Slide out when a favorite is on today
      </label>
      <p className="plate-hint">
        Shows once each time you open the app, in place of the ★ card at the top of Plan until you close it.
      </p>

      <h2 className="section-title section-heading">Weekly recap</h2>
      <label className="toggle">
        <input
          type="checkbox"
          checked={showWeekRecap}
          onChange={(event) => onShowWeekRecapChange(event.target.checked)}
        />
        Show 🎁 Your week on a plate on Sundays
      </label>
      <p className="plate-hint">Slides on the Log tab about the meals you logged that Monday to Sunday.</p>
      {/* Any day, so it can be seen before Sunday, by a classmate trying the app, or after Sunday's button is gone. */}
      {latestRecap ? (
        <button type="button" className="choice-button stacked-button" onClick={() => setRecapOpen(true)}>
          🎁 See the recap for {weekLabel(latestRecap.week)}
        </button>
      ) : (
        <p className="plate-hint">Nothing was logged {weekLabel(latestWeek)}, so there's no recap to see yet.</p>
      )}
      {latestRecap && recapOpen && (
        <WeekRecapSlides
          recap={latestRecap}
          dailyProteinTarget={dailyProteinTarget}
          onClose={() => setRecapOpen(false)}
        />
      )}

      <h2 className="section-title section-heading">Tutorial</h2>
      <p className="plate-hint">What every part of the app does, on one page: Plan, Ahead, Log, and Goals.</p>
      <button type="button" className="choice-button stacked-button" onClick={onOpenTutorial}>
        📖 Open the tutorial
      </button>

      {showHomeScreenSteps && (
        <>
          <h2 className="section-title section-heading">📲 Home screen</h2>
          <p className="plate-hint">Open it like an app: full-screen, with its own icon.</p>
          <div className="settings-card">
            <InstallSteps />
          </div>
        </>
      )}

      <section className="danger-zone" aria-labelledby="danger-zone-title">
        <h2 id="danger-zone-title" className="danger-zone-title">
          ⚠️ Clear My Data
        </h2>
        <p className="settings-card-text">
          Your meal log, favorites, ratings, goals, and diet plans are kept only on this device. Clearing them can't
          be undone.
        </p>
        {clearStep === 'cleared' && (
          <p className="settings-card-text settings-done" role="status">
            ✓ Your meal log, favorites, ratings, goals, and diet plans were erased.
          </p>
        )}
        <button type="button" className="choice-button danger-solid-button" onClick={() => setClearStep('confirming')}>
          Clear my data…
        </button>
      </section>
      {clearStep === 'confirming' && (
        <ClearDataDialog
          onConfirm={() => {
            onClearData()
            setClearStep('cleared')
          }}
          onCancel={() => setClearStep('idle')}
        />
      )}
    </>
  )
}
