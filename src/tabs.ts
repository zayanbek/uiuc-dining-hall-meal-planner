/** Every page the app can show. Settings opens from the gear and the tutorial from Settings, not from a tab. */
export type View = 'plan' | 'ahead' | 'log' | 'goals' | 'settings' | 'tutorial'

export type Tab = Exclude<View, 'settings' | 'tutorial'>

/** The tabs under the top bar, in order. */
export const TABS: { id: Tab; label: string }[] = [
  { id: 'plan', label: '🍽️ Plan' },
  { id: 'ahead', label: '📅 Ahead' },
  { id: 'log', label: '📈 Log' },
  { id: 'goals', label: '🎯 Goals' },
]
