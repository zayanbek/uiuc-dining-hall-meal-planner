import { GROUP_LABEL } from './foodGroups.ts'
import { PLATE_SECTIONS, plateGradient, type PlateSection } from './plateSections.ts'

export type PlateGroup = PlateSection['group']

/** Text a screen reader reads but the plate doesn't draw. */
function Hidden({ text }: { text: string }) {
  return <span className="visually-hidden">{text}</span>
}

// More dishes than this in one section are summed up as "+2 more", so the text stays inside the section.
const MAX_DISHES_SHOWN = 2

interface PlateCircleProps {
  /** The dish names in each section; a section with none is drawn empty. */
  dishNamesIn: (group: PlateGroup) => string[]
  selectedGroup: PlateGroup | null
  onSelectGroup: (group: PlateGroup) => void
  /** Written in a section with no dishes, like "None served". */
  emptyTextFor: (group: PlateGroup) => string
  /** What tapping a section lets you do, for screen readers, like "Tap to see or swap." */
  tapHint: string
}

/** A plate drawn like MyPlate, with each section's dishes written on it; tap a section to select it. */
export default function PlateCircle({
  dishNamesIn,
  selectedGroup,
  onSelectGroup,
  emptyTextFor,
  tapHint,
}: PlateCircleProps) {
  const sectionColor = (section: PlateSection) => {
    if (dishNamesIn(section.group).length === 0) return 'var(--plate-empty)'
    return section.group === selectedGroup ? `var(--plate-${section.group}-strong)` : `var(--plate-${section.group})`
  }

  return (
    <div className="plate-circle" style={{ background: plateGradient(sectionColor) }}>
      {PLATE_SECTIONS.map((section) => (
        <span
          key={`divider-${section.group}`}
          className="plate-divider"
          style={{ transform: `rotate(${section.startDegrees}deg)` }}
          aria-hidden="true"
        />
      ))}
      {PLATE_SECTIONS.map((section) => {
        const dishes = dishNamesIn(section.group)
        const shownDishes = dishes.slice(0, MAX_DISHES_SHOWN)
        const hiddenCount = dishes.length - MAX_DISHES_SHOWN
        // A dish alone in its section has room for a third line before its name is cut short.
        const dishClass = dishes.length === 1 ? 'plate-section-dish only-dish' : 'plate-section-dish'
        return (
          <button
            key={section.group}
            type="button"
            className="plate-section"
            style={{
              left: `${section.labelLeftPercent}%`,
              top: `${section.labelTopPercent}%`,
              width: `${section.labelWidthPercent}%`,
            }}
            aria-pressed={selectedGroup === section.group}
            onClick={() => onSelectGroup(section.group)}
          >
            {/* The spoken name is the visible words with hidden punctuation: "Protein: Eggs, Toast. Tap to …" */}
            <span className="plate-section-name">
              {GROUP_LABEL[section.group]}
              <Hidden text=":" />
            </span>
            {dishes.length === 0 ? (
              <span className="plate-section-dish">
                {emptyTextFor(section.group)}
                <Hidden text="." />
              </span>
            ) : (
              shownDishes.map((name, index) => (
                <span key={name} className={dishClass}>
                  {name}
                  <Hidden text={index === shownDishes.length - 1 && hiddenCount <= 0 ? '.' : ','} />
                </span>
              ))
            )}
            {hiddenCount > 0 && (
              <span className="plate-section-more">
                +{hiddenCount} more
                <Hidden text="." />
              </span>
            )}
            <Hidden text={tapHint} />
          </button>
        )
      })}
    </div>
  )
}
