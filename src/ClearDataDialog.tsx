import { useEffect, useRef } from 'react'

interface ClearDataDialogProps {
  onConfirm: () => void
  onCancel: () => void
}

/**
 * The popup that has to be answered before Clear my data erases anything. It dims the page; Cancel starts
 * focused so a stray Enter keeps the data, and Escape or a tap outside the box also cancels.
 */
export default function ClearDataDialog({ onConfirm, onCancel }: ClearDataDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  // A modal <dialog> keeps focus inside it and puts everything behind it out of reach.
  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    cancelRef.current?.focus()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="danger-dialog"
      aria-labelledby="clear-data-title"
      // Escape fires "cancel"; handled here so the page, not the browser, decides what closing means.
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      // A tap on the dimmed area lands on the dialog itself, outside its inner box.
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
    >
      <div className="danger-dialog-box">
        <p className="danger-dialog-icon" aria-hidden="true">
          ⚠️
        </p>
        <h2 id="clear-data-title" className="danger-dialog-title">
          Erase all your data?
        </h2>
        <p>This permanently deletes, from this device:</p>
        <ul className="danger-dialog-list">
          <li>every plate in your meal log, and the outside foods you saved</li>
          <li>your favorite dishes</li>
          <li>your star ratings</li>
          <li>your saved goals</li>
          <li>your saved diet plans and personalized diet rules</li>
        </ul>
        <p className="danger-dialog-note">
          A plan in use goes back to the diet it started from. Your diet and allergies stay.
        </p>
        <p className="danger-dialog-note">
          This can't be undone. Ratings you already shared still count in everyone's averages.
        </p>
        <div className="danger-dialog-actions">
          <button ref={cancelRef} type="button" className="choice-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="choice-button danger-solid-button" onClick={onConfirm}>
            Erase everything
          </button>
        </div>
      </div>
    </dialog>
  )
}
