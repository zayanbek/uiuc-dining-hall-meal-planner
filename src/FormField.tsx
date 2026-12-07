import type { ReactNode } from 'react'

interface FormFieldProps {
  label: string
  error?: string
  showError: boolean
  children: ReactNode
}

/** A form field: its label above, the input, and the error under it once the viewer has tried to save. */
export default function FormField({ label, error, showError, children }: FormFieldProps) {
  return (
    <div className="goals-field">
      <span className="goals-label">{label}</span>
      {children}
      {showError && error && (
        <span className="goals-error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
