import { DINING_HALLS, type HallId } from '../shared/menuTypes.ts'
import type { Theme } from './savedSettings.ts'
import { TABS, type View } from './tabs.ts'
import TopBarPicker, { type PickerOption } from './TopBarPicker.tsx'

const HALL_OPTIONS: PickerOption<HallId>[] = DINING_HALLS.map((hall) => ({
  id: hall.id,
  label: hall.shortName,
  detail: hall.name,
}))
interface TopBarProps {
  view: View
  onViewChange: (view: View) => void
  hall: HallId
  onHallChange: (hall: HallId) => void
  /** Saved plans first, then the listed diets; built by App, which knows the plans. */
  dietOptions: PickerOption<string>[]
  dietValue: string
  /** Shown in the Diet box before a first-time visitor has picked a diet. */
  dietPlaceholder?: string
  onDietChange: (id: string) => void
  theme: Theme
  onToggleTheme: () => void
}

/**
 * The bar across the top: which dining hall, which diet the menu is checked against, a light/dark switch, Settings,
 * and the Plan / Ahead / Log / Goals tabs.
 */
export default function TopBar({
  view,
  onViewChange,
  hall,
  onHallChange,
  dietOptions,
  dietValue,
  dietPlaceholder,
  onDietChange,
  theme,
  onToggleTheme,
}: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar-row">
        <img src="/favicon.svg" alt="" className="top-bar-icon" />
        <TopBarPicker label="Hall" value={hall} options={HALL_OPTIONS} onChange={onHallChange} className="top-bar-hall" />
        <TopBarPicker
          label="Diet"
          value={dietValue}
          placeholder={dietPlaceholder}
          options={dietOptions}
          onChange={onDietChange}
          className="top-bar-diet"
        />
        <button
          type="button"
          className="top-bar-icon-button"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
        <button
          type="button"
          className="top-bar-icon-button"
          aria-label="Settings"
          // The tutorial is part of Settings, so the gear stays lit there too.
          aria-current={view === 'settings' || view === 'tutorial' ? 'page' : undefined}
          onClick={() => onViewChange('settings')}
        >
          ⚙️
        </button>
      </div>
      <nav className="top-bar-tabs" aria-label="Sections">
        {TABS.map((option) => (
          <button
            key={option.id}
            type="button"
            className="top-bar-tab"
            aria-current={view === option.id ? 'page' : undefined}
            onClick={() => onViewChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </nav>
    </header>
  )
}
