import { useEffect, useRef, useState, type ReactNode } from 'react'
import { findHall } from '../../shared/menuTypes.ts'
import { makeShareImage, shareContent, shareOrDownload } from './recapShare.ts'
import { weekLabel, type WeekRecap } from './weekRecap.ts'

interface WeekRecapSlidesProps {
  recap: WeekRecap
  dailyProteinTarget: number
  onClose: () => void
}

/** At most this many loved dishes are named on their slide; the rest are counted. */
const LOVED_DISHES_SHOWN = 4

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/** A slide: a small line above, a big number or name, and smaller lines below. */
function Slide({ above, big, below }: { above: string; big: ReactNode; below: ReactNode }) {
  return (
    <>
      <p className="recap-above">{above}</p>
      <p className="recap-big">{big}</p>
      <div className="recap-below">{below}</div>
    </>
  )
}

/** The week's slides, in order; a slide with nothing to say is left out. */
function slidesFor(recap: WeekRecap, dailyProteinTarget: number, goodbyeButtons: ReactNode): ReactNode[] {
  const hallName = (id: string) => findHall(id)?.shortName ?? id
  const loved = recap.lovedNewDishes
  const slides: (ReactNode | null)[] = [
    <Slide
      key="intro"
      above="🎁 Your week on a plate"
      big={weekLabel(recap.week)}
      below={<p>Tap to see how you ate →</p>}
    />,
    <Slide
      key="meals"
      above="This week you ate"
      big={recap.mealCount}
      below={
        <p>
          {recap.mealCount === 1 ? 'meal' : 'meals'}{' '}
          {recap.hallCount === 1
            ? `all at ${hallName(recap.topHall.hall)}`
            : `at ${recap.hallCount} dining halls`}
        </p>
      }
    />,
    recap.hallCount > 1 ? (
      <Slide
        key="hall"
        above="Your go-to hall was"
        big={hallName(recap.topHall.hall)}
        below={<p>{`${recap.topHall.mealCount} of your ${recap.mealCount} meals`}</p>}
      />
    ) : null,
    <Slide
      key="protein"
      above="You averaged"
      big={`${recap.averageProteinGrams} g`}
      below={
        <>
          <p>of protein a day</p>
          <p className="recap-detail">
            and reached your {dailyProteinTarget} g target on {recap.proteinTargetDays} of 7 days
          </p>
        </>
      }
    />,
    <Slide
      key="calories"
      above="And about"
      big={recap.averageCalories.toLocaleString()}
      below={
        <>
          <p>calories a day</p>
          <p className="recap-detail">on the {plural(recap.daysLogged, 'day')} you logged</p>
        </>
      }
    />,
    loved.length > 0 ? (
      <Slide
        key="loved"
        above={loved.length === 1 ? 'A new dish you loved' : `${loved.length} new dishes you loved`}
        big="⭐"
        below={
          <>
            <ul className="recap-dishes">
              {loved.slice(0, LOVED_DISHES_SHOWN).map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            {loved.length > LOVED_DISHES_SHOWN && (
              <p className="recap-detail">and {loved.length - LOVED_DISHES_SHOWN} more</p>
            )}
            <p className="recap-detail">First time this week, and you rated them 5★</p>
          </>
        }
      />
    ) : null,
    <Slide
      key="goodbye"
      above="That's your week!"
      big="👋"
      below={
        <>
          <p>See you next Sunday.</p>
          {goodbyeButtons}
        </>
      }
    />,
  ]
  return slides.filter((slide) => slide !== null)
}

type ShareState =
  | { step: 'making' }
  | { step: 'ready'; file: File }
  | { step: 'done'; file: File; message: string }
  | { step: 'failed'; message: string }

/**
 * "Your week on a plate": full-screen slides, one stat each. Tap the right of the screen (or →) for the next slide,
 * the left (or ←) to go back, ✕ or Escape to close.
 */
export default function WeekRecapSlides({ recap, dailyProteinTarget, onClose }: WeekRecapSlidesProps) {
  // The picture is drawn when the slides open, so it is ready by the last slide: Safari only opens the share sheet
  // straight from a tap, not after waiting for a picture to be drawn.
  const [share, setShare] = useState<ShareState>({ step: 'making' })
  useEffect(() => {
    let current = true
    makeShareImage(shareContent(recap, dailyProteinTarget))
      .then((file) => current && setShare({ step: 'ready', file }))
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error)
        if (current) setShare({ step: 'failed', message: `Couldn't make the picture: ${message}` })
      })
    return () => {
      current = false
    }
  }, [recap, dailyProteinTarget])

  const sharePicture = (file: File) => {
    shareOrDownload(file)
      .then((result) => {
        const messages = {
          shared: '✓ Shared',
          cancelled: '',
          downloaded: '✓ Saved to your downloads as a picture',
        }
        setShare({ step: 'done', file, message: messages[result] })
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error)
        setShare({ step: 'done', file, message: `Couldn't share: ${message}. Try again.` })
      })
  }

  // The buttons sit inside the tap area, so each one stops its tap from also changing the slide.
  const goodbyeButtons = (
    <>
      <div className="recap-buttons">
        <button
          type="button"
          className="recap-close-button recap-share-button"
          disabled={share.step === 'making' || share.step === 'failed'}
          onClick={(event) => {
            event.stopPropagation()
            if (share.step === 'ready' || share.step === 'done') sharePicture(share.file)
          }}
        >
          {share.step === 'making' ? 'Making your picture…' : '↗ Share my week'}
        </button>
        <button
          type="button"
          className="recap-close-button recap-close-plain"
          onClick={(event) => {
            event.stopPropagation()
            onClose()
          }}
        >
          Close
        </button>
      </div>
      {(share.step === 'done' || share.step === 'failed') && share.message && (
        <p className="recap-detail" role="status">
          {share.message}
        </p>
      )}
    </>
  )

  const slides = slidesFor(recap, dailyProteinTarget, goodbyeButtons)
  const [index, setIndex] = useState(0)
  const dialog = useRef<HTMLDivElement>(null)
  const goTo = (next: number) => setIndex(Math.min(Math.max(next, 0), slides.length - 1))

  useEffect(() => {
    dialog.current?.focus()
    // The page underneath stays put while the slides are open.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <div
      ref={dialog}
      className={`recap recap-color-${index % 5}`}
      role="dialog"
      aria-modal="true"
      aria-label="Your week on a plate"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
        if (event.key === 'ArrowRight' || event.key === ' ') goTo(index + 1)
        if (event.key === 'ArrowLeft') goTo(index - 1)
      }}
      onClick={(event) => {
        // The left third goes back; anywhere else goes forward.
        const { left, width } = event.currentTarget.getBoundingClientRect()
        goTo(event.clientX - left < width / 3 ? index - 1 : index + 1)
      }}
    >
      <div className="recap-top">
        <div className="recap-progress" aria-hidden="true">
          {slides.map((_, barIndex) => (
            <span key={barIndex} className={`recap-bar${barIndex <= index ? ' is-done' : ''}`} />
          ))}
        </div>
        <button
          type="button"
          className="recap-x"
          aria-label="Close"
          onClick={(event) => {
            event.stopPropagation()
            onClose()
          }}
        >
          ✕
        </button>
      </div>
      <div className="recap-slide" aria-live="polite">
        {slides[index]}
      </div>
      <p className="recap-hint" aria-hidden="true">
        {index === 0 ? '' : '← Tap left to go back'}
      </p>
    </div>
  )
}
