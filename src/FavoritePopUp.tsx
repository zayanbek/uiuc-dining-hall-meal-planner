import type { ReactNode } from 'react'
import SlideOut from './SlideOut.tsx'

interface FavoritePopUpProps {
  /** The favorites found so far, with their hall buttons; it can grow while later meals are checked. */
  children: ReactNode
  onClose: () => void
  onTurnOff: () => void
}

/**
 * Slides out when the app opens and a favorite is served today. The menus take a few seconds to check, so it
 * never gets in the way (see SlideOut). "Got it", ✕, or Escape closes it for this visit; "Stop these pop-ups"
 * turns them off.
 */
export default function FavoritePopUp({ children, onClose, onTurnOff }: FavoritePopUpProps) {
  return (
    <SlideOut
      title="★ Your favorites are on today"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="choice-button" onClick={onClose}>
            Got it
          </button>
          <button type="button" className="link-button" onClick={onTurnOff}>
            Stop these pop-ups
          </button>
        </>
      }
    >
      {children}
    </SlideOut>
  )
}
