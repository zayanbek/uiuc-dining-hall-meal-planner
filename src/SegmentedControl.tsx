// A row of choices in one rounded track, with a highlight that slides to the picked one.

interface Segment<Value extends string> {
  value: Value
  label: string
  icon?: string
  detail?: string
}

interface SegmentedControlProps<Value extends string> {
  label: string
  segments: Segment<Value>[]
  value: Value
  onChange: (value: Value) => void
}

export default function SegmentedControl<Value extends string>({
  label,
  segments,
  value,
  onChange,
}: SegmentedControlProps<Value>) {
  const selectedIndex = Math.max(
    0,
    segments.findIndex((segment) => segment.value === value),
  )
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      <span
        className="segmented-thumb"
        aria-hidden="true"
        style={{
          width: `calc((100% - 8px) / ${segments.length})`,
          transform: `translateX(${selectedIndex * 100}%)`,
        }}
      />
      {segments.map((segment) => (
        <button
          key={segment.value}
          type="button"
          role="radio"
          aria-checked={segment.value === value}
          className="segmented-option"
          onClick={() => onChange(segment.value)}
        >
          {segment.icon && (
            <span className="segmented-icon" aria-hidden="true">
              {segment.icon}
            </span>
          )}
          <span className="segmented-label">{segment.label}</span>
          {segment.detail && <span className="segmented-detail">{segment.detail}</span>}
        </button>
      ))}
    </div>
  )
}
