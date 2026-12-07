import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { nextOptionIndex } from './pickerKeys.ts'

export interface PickerOption<T extends string> {
  id: T
  label: string
  /** A second, quieter line under the label, such as the hall's full name or what a diet rules out. */
  detail?: string
}

interface TopBarPickerProps<T extends string> {
  label: string
  value: T
  options: readonly PickerOption<T>[]
  onChange: (value: T) => void
  className: string
  /** Shown in place of the picked option's label, with nothing checked, until the viewer picks one themselves. */
  placeholder?: string
}

/**
 * A dropdown for the top bar drawn by the app instead of the browser, so its list matches the app's cards
 * in light and dark mode. Tap the box to open; tap an option, or use the arrow keys and Enter, to pick;
 * Escape or a tap outside closes it.
 */
export default function TopBarPicker<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  placeholder,
}: TopBarPickerProps<T>) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
  const listId = useId()
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.id === value),
  )

  // Opening moves focus to the picked option, so the arrow keys start from there.
  useEffect(() => {
    if (open) optionRefs.current[selectedIndex]?.focus()
  }, [open, selectedIndex])

  // A tap anywhere outside the picker closes it.
  useEffect(() => {
    if (!open) return
    const closeIfOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeIfOutside)
    return () => document.removeEventListener('pointerdown', closeIfOutside)
  }, [open])

  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }
  const pick = (picked: T) => {
    onChange(picked)
    close()
  }
  const onListKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    const focused = optionRefs.current.indexOf(document.activeElement as HTMLButtonElement)
    const next = nextOptionIndex(focused, event.key, options.length)
    if (next !== null) {
      event.preventDefault()
      optionRefs.current[next]?.focus()
    }
  }

  const current = options[selectedIndex]
  return (
    <div ref={rootRef} className={`top-bar-control ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        className="top-bar-select"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
      >
        {/* Spoken as "Hall: ISR", the words on the button with a hidden colon between them. */}
        <span className="top-bar-label">
          {label}
          <span className="visually-hidden">:</span>
        </span>
        <span className="top-bar-value">{placeholder ?? current.label}</span>
        <span className={`top-bar-arrow${open ? ' top-bar-arrow-open' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div id={listId} className="picker-panel" role="listbox" aria-label={label} onKeyDown={onListKeyDown}>
          {options.map((option, index) => {
            const selected = placeholder === undefined && option.id === value
            return (
              <button
                key={option.id}
                ref={(element) => {
                  optionRefs.current[index] = element
                }}
                type="button"
                role="option"
                aria-selected={selected}
                className="picker-option"
                onClick={() => pick(option.id)}
              >
                <span className="picker-option-text">
                  <span className="picker-option-label">{option.label}</span>
                  {option.detail && <span className="picker-option-detail">{option.detail}</span>}
                </span>
                {selected && (
                  <span className="picker-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
