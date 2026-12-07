interface InstallHintCardProps {
  onDismiss: () => void
}

/** The iPhone's Share symbol (a box with an arrow out of the top), drawn so the step matches the button. */
function ShareIcon() {
  return (
    <svg className="share-icon" viewBox="0 0 16 20" aria-label="Share" role="img">
      <path d="M8 1v11M4 5l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 8H2v11h12V8h-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

/** How to add the app to an iPhone or iPad home screen; shown on the Plan card and in Settings. */
export function InstallSteps() {
  return (
    <>
      <ol className="tutorial-list">
        <li>
          Tap Share{' '}
          <span className="tutorial-key">
            <ShareIcon />
          </span>{' '}
          (at the bottom in Safari, at the top in Chrome).
        </li>
        <li>
          Tap <span className="tutorial-key">Add to Home Screen</span>. If you don't see it, scroll down or tap{' '}
          <span className="tutorial-key">More</span>.
        </li>
        <li>
          Tap <span className="tutorial-key">Add</span>.
        </li>
      </ol>
      <p className="plate-hint">The home-screen app keeps its own meal log, favorites, and goals, so it starts empty.</p>
    </>
  )
}

/**
 * At the top of Plan on an iPhone or iPad browser tab, on the first visit it can appear. After that visit the
 * steps are only in Settings.
 */
export default function InstallHintCard({ onDismiss }: InstallHintCardProps) {
  return (
    <section className="welcome-card install-hint" aria-labelledby="install-hint-title">
      <h2 id="install-hint-title" className="section-title">
        📲 Add it to your home screen
      </h2>
      <p className="welcome-intro">Open it like an app: full-screen, with its own icon.</p>
      <InstallSteps />
      <p className="plate-hint">You can find this again in ⚙️ Settings.</p>
      <button type="button" className="choice-button stacked-button" onClick={onDismiss}>
        Got it
      </button>
    </section>
  )
}
