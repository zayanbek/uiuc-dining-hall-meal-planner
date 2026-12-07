import { useEffect, useId, type ReactNode } from 'react'

interface SlideOutProps {
  title: ReactNode
  children: ReactNode
  /** The buttons along the bottom, like "Got it". */
  actions: ReactNode
  onClose: () => void
}

/**
 * A notice that slides out from the right edge, near the bottom, like the favorites pop-up and the menu-changed
 * note. It never dims the page or takes focus: whatever the viewer started doing keeps working beside it.
 * ✕ or Escape closes it.
 */
export default function SlideOut({ title, children, actions, onClose }: SlideOutProps) {
  const titleId = useId()
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <aside className="slide-out" aria-labelledby={titleId}>
      <div className="slide-out-header">
        <h2 id={titleId} className="section-title">
          {title}
        </h2>
        <button type="button" className="slide-out-close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      {children}
      <div className="slide-out-actions">{actions}</div>
    </aside>
  )
}
