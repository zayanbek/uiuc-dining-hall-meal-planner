import type { Tab } from './tabs.ts'

/** The parts of the tutorial page, in reading order. A part about a tab ends with a button that opens it. */
export const TUTORIAL_SECTIONS = [
  { id: 'start', title: '👋 Getting started' },
  { id: 'menu', title: '🍽️ Plan: reading the menu', tab: 'plan' },
  { id: 'plate', title: '🥗 Plan: making a plate', tab: 'plan' },
  { id: 'favorites', title: '★ Favorites', tab: 'plan' },
  { id: 'ahead', title: '📅 Ahead: compare the halls', tab: 'ahead' },
  { id: 'log', title: '📈 Log: what you ate', tab: 'log' },
  { id: 'goals', title: '🎯 Goals: your own targets', tab: 'goals' },
  { id: 'data', title: '🔒 Your data' },
] as const satisfies readonly { id: string; title: string; tab?: Tab }[]

export type TutorialSectionId = (typeof TUTORIAL_SECTIONS)[number]['id']
