import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatNumber, yTicks } from './chartScale.ts'

export interface ChartPoint {
  date: string // YYYY-MM-DD
  value: number | null
  mealsLogged: number
}

interface LineChartProps {
  title: string
  unit: string
  points: ChartPoint[]
  target?: { value: number; label: string }
}

const HEIGHT = 170
const TOOLTIP_DATE: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }
const PADDING = { top: 14, right: 52, bottom: 24, left: 40 }

function parseDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function axisLabel(date: string, everyDay: boolean): string {
  const day = parseDate(date)
  return everyDay
    ? day.toLocaleDateString(undefined, { weekday: 'short' })
    : day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/** Keeps track of an element's width, so the chart draws at its real size instead of being stretched. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** One nutrient over time: a line that breaks on days with nothing logged, with a tooltip on hover or tap. */
export default function LineChart({ title, unit, points, target }: LineChartProps) {
  const [containerRef, width] = useWidth()
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const ticks = yTicks(
    points.map((point) => point.value),
    target?.value,
  )
  const top = ticks[ticks.length - 1]
  const plotWidth = Math.max(0, width - PADDING.left - PADDING.right)
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom
  const x = (index: number) =>
    PADDING.left + (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth)
  const y = (value: number) => PADDING.top + plotHeight - (value / top) * plotHeight

  // Start a new piece of line after every gap, so a day with nothing logged is not drawn as zero.
  let path = ''
  points.forEach((point, index) => {
    if (point.value === null) return
    const previous = points[index - 1]
    path += `${previous?.value == null ? 'M' : 'L'}${x(index).toFixed(1)},${y(point.value).toFixed(1)} `
  })

  const everyDay = points.length <= 7
  const labelEvery = everyDay ? 1 : 7
  const lastLoggedIndex = points.findLastIndex((point) => point.value !== null)
  const lastValue = lastLoggedIndex >= 0 ? points[lastLoggedIndex].value : null

  const nearestIndex = (clientX: number, element: Element) => {
    const left = element.getBoundingClientRect().left
    const fraction = (clientX - left - PADDING.left) / (plotWidth || 1)
    return Math.min(points.length - 1, Math.max(0, Math.round(fraction * (points.length - 1))))
  }
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) =>
    setActiveIndex(nearestIndex(event.clientX, event.currentTarget))
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const step = event.key === 'ArrowLeft' ? -1 : 1
    const from = activeIndex ?? (step === 1 ? -1 : points.length)
    setActiveIndex(Math.min(points.length - 1, Math.max(0, from + step)))
  }

  const active = activeIndex === null ? null : points[activeIndex]
  const activeX = activeIndex === null ? 0 : x(activeIndex)

  return (
    <figure className="chart">
      <figcaption className="chart-title">{title}</figcaption>
      <div ref={containerRef} className="chart-frame">
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`${title} by day. Use the left and right arrow keys to read each day.`}
            tabIndex={0}
            onPointerMove={onPointerMove}
            onPointerDown={onPointerMove}
            onPointerLeave={() => setActiveIndex(null)}
            onKeyDown={onKeyDown}
            onBlur={() => setActiveIndex(null)}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  className="chart-grid"
                  x1={PADDING.left}
                  x2={PADDING.left + plotWidth}
                  y1={y(tick)}
                  y2={y(tick)}
                />
                <text className="chart-axis-text" x={PADDING.left - 6} y={y(tick)} dy="0.32em" textAnchor="end">
                  {formatNumber(tick)}
                </text>
              </g>
            ))}
            {points.map((point, index) =>
              index % labelEvery === (points.length - 1) % labelEvery ? (
                <text key={point.date} className="chart-axis-text" x={x(index)} y={HEIGHT - 6} textAnchor="middle">
                  {axisLabel(point.date, everyDay)}
                </text>
              ) : null,
            )}
            {target && (
              <g>
                <line
                  className="chart-target"
                  x1={PADDING.left}
                  x2={PADDING.left + plotWidth}
                  y1={y(target.value)}
                  y2={y(target.value)}
                />
                <text className="chart-axis-text" x={PADDING.left + 4} y={y(target.value) - 5}>
                  {target.label}
                </text>
              </g>
            )}
            {active && (
              <line
                className="chart-crosshair"
                x1={activeX}
                x2={activeX}
                y1={PADDING.top}
                y2={PADDING.top + plotHeight}
              />
            )}
            <path className="chart-line" d={path} />
            {points.map((point, index) =>
              point.value === null ? null : (
                <circle
                  key={point.date}
                  className="chart-dot"
                  cx={x(index)}
                  cy={y(point.value)}
                  r={index === activeIndex ? 6 : 4}
                />
              ),
            )}
            {lastValue !== null && (
              <text className="chart-end-label" x={x(lastLoggedIndex) + 8} y={y(lastValue)} dy="0.32em">
                {formatNumber(lastValue)}
              </text>
            )}
          </svg>
        )}
        {active && (
          <div
            className="chart-tooltip"
            role="status"
            style={{ left: Math.min(Math.max(activeX, 70), width - 70) }}
          >
            <strong>{active.value === null ? 'Nothing logged' : `${formatNumber(active.value)} ${unit}`}</strong>
            <span>
              {parseDate(active.date).toLocaleDateString(undefined, TOOLTIP_DATE)}
              {active.mealsLogged > 0 && ` · ${active.mealsLogged} meal${active.mealsLogged === 1 ? '' : 's'}`}
            </span>
          </div>
        )}
      </div>
    </figure>
  )
}
